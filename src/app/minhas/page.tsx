import type { Metadata } from "next";
import Link from "next/link";
import { StatusTag } from "@/components/bits";
import { ActionForm, PhotoField } from "@/components/form";
import { cancelSignup, reportAttendance } from "@/lib/actions";
import { dateLong, dateRange, whatsappLink, type SignupStatus } from "@/lib/shared";
import { db, requireProfile } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Minhas participações" };

type Row = {
  id: string; status: SignupStatus; attended: boolean | null; created_at: string;
  projects: { name: string; slug: string; project_contacts: { contact_name: string; whatsapp: string } | null } | null;
  events: { starts_at: string; ends_at: string | null; location: string; cancelled_at: string | null } | null;
};
type Saved = { project_id: string; projects: { name: string; slug: string } | null };

const Title = ({ row }: { row: Row }) =>
  row.projects ? <h3><Link href={`/p/${row.projects.slug}`}>{row.projects.name}</Link></h3> : <h3>Projeto fora do ar</h3>;

/** Falar com o responsável e desistir, sem precisar voltar à página do projeto. */
function Manage({ row, me }: { row: Row; me: string }) {
  const contact = row.projects?.project_contacts;
  const when = row.events ? `, ${dateLong(row.events.starts_at)}` : "";
  return (
    <div className="row">
      {contact && row.status !== "pending" && (
        <a className="btn alt small" target="_blank" rel="noreferrer"
          href={whatsappLink(contact.whatsapp, `Oi! Sou ${me} e vim pelo Dar a Mão. É sobre o projeto ${row.projects!.name}${when}.`)}>
          Chamar {contact.contact_name} no WhatsApp
        </a>
      )}
      <ActionForm inline variant="quiet" action={cancelSignup} label={row.status === "pending" ? "Cancelar pedido" : row.events ? "Não vou mais" : "Tirar interesse"}
        confirm="Cancelar mesmo" about={`${row.projects?.name ?? "projeto"}${when}`} fields={{ signup: row.id }} />
    </div>
  );
}

function Report({ row, userId, name }: { row: Row; userId: string; name: string }) {
  const interest = row.status === "interest";
  return (
    <div className="item">
      <Title row={row} />
      <p>{interest ? "Você marcou interesse. Já foi ajudar?" : `Você foi? ${dateLong(row.events!.starts_at)}`}</p>
      <details>
        <summary className="btn alt">{interest ? "Já fui" : "Fui, vou contar"}</summary>
        <div style={{ marginTop: "1rem" }}>
          <ActionForm action={reportAttendance} label="Publicar" fields={{ signup: row.id, went: "yes" }}>
            <label>Como foi? <small>Opcional. Aparece na página do projeto, com seu nome para quem tem conta.</small>
              <textarea name="story" maxLength={1000} />
            </label>
            <PhotoField folder={`users/${userId}`} label="Foto (opcional)" />
            <label className="check"><input type="checkbox" name="recommend" />Recomendo este projeto</label>
          </ActionForm>
        </div>
      </details>
      {!interest && <ActionForm inline variant="quiet" action={reportAttendance} label="Não fui" fields={{ signup: row.id, went: "no" }} />}
      {interest && <Manage row={row} me={name} />}
    </div>
  );
}

export default async function MinePage() {
  const me = await requireProfile("/minhas");
  const supabase = await db();
  const [{ data: rows }, { data: saved }] = await Promise.all([
    supabase.from("signups")
      .select("id, status, attended, created_at, projects (name, slug, project_contacts (contact_name, whatsapp)), events (starts_at, ends_at, location, cancelled_at)")
      .eq("user_id", me.id).neq("status", "cancelled").order("created_at", { ascending: false }).returns<Row[]>(),
    supabase.from("saves").select("project_id, projects (name, slug)").eq("user_id", me.id).returns<Saved[]>(),
  ]);
  const now = new Date().toISOString();
  const all = rows ?? [];
  const past = (r: Row) => Boolean(r.events && r.events.starts_at <= now);
  // Dá uma semana para a pessoa combinar antes de perguntar se ela já foi.
  const weekAgo = new Date(Date.parse(now) - 7 * 864e5).toISOString();
  const waiting = all.filter((r) => r.status === "interest" && r.attended === null && r.created_at > weekAgo);
  const ask = all.filter((r) => r.attended === null && ((r.status === "interest" && r.created_at <= weekAgo) || (r.status === "confirmed" && past(r) && !r.events?.cancelled_at)));
  const upcoming = all.filter((r) => r.events && !past(r)).sort((a, b) => a.events!.starts_at.localeCompare(b.events!.starts_at));
  const asked = new Set(ask.map((r) => r.id));
  const others = all.filter((r) => r.events && past(r) && !r.attended && !asked.has(r.id));
  const outcome = (r: Row) => r.attended === false ? "Você não foi" : r.events!.cancelled_at ? "A data foi cancelada"
    : r.status === "pending" ? "Ficou sem resposta" : r.status === "declined" ? "Sem vaga" : "Passou";
  const done = all.filter((r) => r.attended);

  return (
    <div className="narrow page stack-lg">
      <h1>Minhas participações</h1>
      {all.length === 0 && <div className="box"><p>Você ainda não se inscreveu em nenhum projeto.</p><Link className="btn" href="/">Ver projetos</Link></div>}
      {ask.length > 0 && <section className="box warm"><h2>Como foi?</h2><div>{ask.map((r) => <Report key={r.id} row={r} userId={me.id} name={me.name ?? ""} />)}</div></section>}
      {upcoming.length > 0 && (
        <section className="stack"><h2>Próximas</h2><div>
          {upcoming.map((r) => (
            <div key={r.id} className="item">
              <Title row={r} />
              <p><span className="date">{dateRange(r.events!)}</span><br /><span className="muted">{r.events!.location}</span></p>
              <p>{r.events!.cancelled_at ? <span className="tag declined">Esta data foi cancelada</span> : <StatusTag status={r.status} />}</p>
              {!r.events!.cancelled_at && r.status !== "declined" && <Manage row={r} me={me.name ?? ""} />}
            </div>
          ))}
        </div></section>
      )}
      {waiting.length > 0 && (
        <section className="stack"><h2>Combine o seu dia</h2><div>
          {waiting.map((r) => <div key={r.id} className="item"><Title row={r} /><p>Você marcou interesse. Combine o melhor dia com o responsável.</p><Manage row={r} me={me.name ?? ""} /></div>)}
        </div></section>
      )}
      {done.length > 0 && <section className="stack"><h2>Você já ajudou</h2><div>{done.map((r) => <div key={r.id} className="item"><Title row={r} /></div>)}</div></section>}
      {others.length > 0 && (
        <section className="stack"><h2>Passadas</h2><div>
          {others.map((r) => <div key={r.id} className="item"><Title row={r} /><p className="small muted"><span className="date">{dateLong(r.events!.starts_at)}</span></p><p><span className="tag">{outcome(r)}</span></p></div>)}
        </div></section>
      )}
      {Boolean(saved?.length) && (
        <section className="stack"><h2>Salvos</h2><div>
          {saved!.filter((s) => s.projects).map((s) => <div key={s.project_id} className="item"><h3><Link href={`/p/${s.projects!.slug}`}>{s.projects!.name}</Link></h3></div>)}
        </div></section>
      )}
    </div>
  );
}

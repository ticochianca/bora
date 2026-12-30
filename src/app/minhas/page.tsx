import type { Metadata } from "next";
import Link from "next/link";
import { StatusTag } from "@/components/bits";
import { ActionForm, PhotoField } from "@/components/form";
import { reportAttendance } from "@/lib/actions";
import { dateLong, type SignupStatus } from "@/lib/shared";
import { db, requireProfile } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Minhas participações" };

type Row = {
  id: string; status: SignupStatus; attended: boolean | null; created_at: string;
  projects: { name: string; slug: string } | null;
  events: { starts_at: string; location: string; cancelled_at: string | null } | null;
};
type Saved = { project_id: string; projects: { name: string; slug: string } | null };

const Title = ({ row }: { row: Row }) =>
  row.projects ? <h3><Link href={`/p/${row.projects.slug}`}>{row.projects.name}</Link></h3> : <h3>Projeto fora do ar</h3>;

function Report({ row, userId }: { row: Row; userId: string }) {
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
    </div>
  );
}

export default async function MinePage() {
  const me = await requireProfile("/minhas");
  const supabase = await db();
  const [{ data: rows }, { data: saved }] = await Promise.all([
    supabase.from("signups")
      .select("id, status, attended, created_at, projects (name, slug), events (starts_at, location, cancelled_at)")
      .eq("user_id", me.id).neq("status", "cancelled").order("created_at", { ascending: false }).returns<Row[]>(),
    supabase.from("saves").select("project_id, projects (name, slug)").eq("user_id", me.id).returns<Saved[]>(),
  ]);
  const now = new Date().toISOString();
  const all = rows ?? [];
  const past = (r: Row) => Boolean(r.events && r.events.starts_at <= now);
  const ask = all.filter((r) => r.attended === null && (r.status === "interest" || (r.status === "confirmed" && past(r) && !r.events?.cancelled_at)));
  const upcoming = all.filter((r) => r.events && !past(r)).sort((a, b) => a.events!.starts_at.localeCompare(b.events!.starts_at));
  const done = all.filter((r) => r.attended);

  return (
    <div className="narrow page stack-lg">
      <h1>Minhas participações</h1>
      {all.length === 0 && <div className="box"><p>Você ainda não se inscreveu em nenhum projeto.</p><Link className="btn" href="/">Ver projetos</Link></div>}
      {ask.length > 0 && <section className="box warm"><h2>Como foi?</h2><div>{ask.map((r) => <Report key={r.id} row={r} userId={me.id} />)}</div></section>}
      {upcoming.length > 0 && (
        <section className="stack"><h2>Próximas</h2><div>
          {upcoming.map((r) => (
            <div key={r.id} className="item">
              <Title row={r} />
              <p>{dateLong(r.events!.starts_at)}<br /><span className="muted">{r.events!.location}</span></p>
              <p>{r.events!.cancelled_at ? <span className="tag declined">A instituição cancelou esta data</span> : <StatusTag status={r.status} />}</p>
            </div>
          ))}
        </div></section>
      )}
      {done.length > 0 && <section className="stack"><h2>Você já ajudou</h2><div>{done.map((r) => <div key={r.id} className="item"><Title row={r} /></div>)}</div></section>}
      {Boolean(saved?.length) && (
        <section className="stack"><h2>Salvos</h2><div>
          {saved!.filter((s) => s.projects).map((s) => <div key={s.project_id} className="item"><h3><Link href={`/p/${s.projects!.slug}`}>{s.projects!.name}</Link></h3></div>)}
        </div></section>
      )}
    </div>
  );
}

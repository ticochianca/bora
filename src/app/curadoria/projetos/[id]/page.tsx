import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusTag } from "@/components/bits";
import { ActionForm, CopyButton, PhotoField } from "@/components/form";
import { addEvent, cancelEvent, curatorAnswer, saveProject } from "@/lib/actions";
import { APPROVALS, CAUSES, CITIES, dateLong, MONEY, plural, showWhatsapp, whatsappLink, type EventRow, type Project, type SignupStatus } from "@/lib/shared";
import { db, requireCurator } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Editar projeto" };

type Signup = {
  id: string; event_id: string | null; status: SignupStatus; companions: number; attended: boolean | null;
  profiles: { name: string; whatsapp: string };
};
type EventWithLink = EventRow & { event_links: { token: string } | null };

const ApprovalOptions = () => Object.entries(APPROVALS).map(([k, v]) => <option key={k} value={k}>{v}</option>);

function People({ list }: { list: Signup[] }) {
  if (!list.length) return <p className="small muted">Ninguém ainda.</p>;
  return (
    <div>
      {list.map((s) => (
        <div key={s.id} className="row between" style={{ paddingBlock: ".35rem" }}>
          <span>{s.profiles.name}{s.companions > 0 && ` +${s.companions}`}, <a href={whatsappLink(s.profiles.whatsapp)} target="_blank" rel="noreferrer">{showWhatsapp(s.profiles.whatsapp)}</a></span>
          <span className="row">
            {s.attended === null ? <StatusTag status={s.status} /> : <span className={`tag ${s.attended ? "confirmed" : ""}`}>{s.attended ? "Foi" : "Não foi"}</span>}
            {s.status === "pending" && <ActionForm inline variant="alt small" action={curatorAnswer} label="Confirmar" fields={{ signup: s.id, accept: "1" }} />}
            {(s.status === "pending" || s.status === "confirmed") && s.attended === null && s.event_id && <ActionForm inline variant="quiet" action={curatorAnswer} label="Recusar" confirm="Recusar mesmo" fields={{ signup: s.id, accept: "0" }} />}
          </span>
        </div>
      ))}
    </div>
  );
}

export default async function EditProject({ params, searchParams }: PageProps<"/curadoria/projetos/[id]">) {
  await requireCurator();
  const { id } = await params;
  const { pedido } = await searchParams;
  const isNew = id === "novo";
  const supabase = await db();

  let project: Partial<Project> = {};
  let contact: { contact_name: string; whatsapp: string } | null = null;
  let events: EventWithLink[] = [];
  let signups: Signup[] = [];
  if (!isNew) {
    const [p, c, e, s] = await Promise.all([
      supabase.from("projects").select("*").eq("id", id).maybeSingle(),
      supabase.from("project_contacts").select("contact_name, whatsapp").eq("project_id", id).maybeSingle(),
      supabase.from("events").select("*, event_links (token)").eq("project_id", id).is("cancelled_at", null).order("starts_at").returns<EventWithLink[]>(),
      supabase.from("signups").select("id, event_id, status, companions, attended, profiles (name, whatsapp)").eq("project_id", id).neq("status", "cancelled").order("created_at").returns<Signup[]>(),
    ]);
    if (!p.data) notFound();
    project = p.data;
    contact = c.data;
    events = e.data ?? [];
    signups = s.data ?? [];
  } else if (typeof pedido === "string") {
    const { data: a } = await supabase.from("applications").select("*").eq("id", pedido).maybeSingle();
    if (a) {
      project = { name: a.name, description: a.what, city: a.city, neighborhood: a.neighborhood };
      contact = { contact_name: a.contact_name, whatsapp: a.contact_whatsapp };
    }
  }

  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const now = new Date().toISOString();
  const upcoming = events.filter((e) => e.starts_at > now);
  const past = events.filter((e) => e.starts_at <= now).reverse();
  const interested = signups.filter((s) => !s.event_id);
  const of = (e: EventRow) => signups.filter((s) => s.event_id === e.id);

  return (
    <div className="stack-lg" style={{ width: "100%", maxWidth: 680 }}>
      <div className="stack">
        <p><Link href="/curadoria/projetos">Todos os projetos</Link></p>
        <h1>{isNew ? "Novo projeto" : project.name}</h1>
        {!isNew && <p><Link href={`/p/${project.slug}`}>Ver página</Link></p>}
      </div>
      <div className="box">
        <ActionForm action={saveProject} label="Salvar projeto" fields={{ id: isNew ? "" : id }}>
          <label>Nome<input name="name" defaultValue={project.name} maxLength={100} required /></label>
          <label>Resumo <small>Uma frase. Aparece na vitrine.</small><input name="summary" defaultValue={project.summary} maxLength={200} required /></label>
          <label>Descrição <small>O que a pessoa vai fazer, o que levar, como é o lugar.</small><textarea name="description" defaultValue={project.description} rows={6} /></label>
          <div className="two">
            <label>Causa<select name="cause" defaultValue={project.cause ?? ""} required><option value="" disabled>Escolha</option>{Object.entries(CAUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Cidade<select name="city" defaultValue={project.city ?? "Recife"}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          </div>
          <label>Bairro<input name="neighborhood" defaultValue={project.neighborhood ?? ""} maxLength={80} /></label>
          <PhotoField folder="projects" label={project.photo_path ? "Trocar foto" : "Foto"} />
          {MONEY && (
            <>
              <label className="check"><input type="checkbox" name="accepts_time" defaultChecked={project.accepts_time ?? true} />Recebe voluntários</label>
              <label className="check"><input type="checkbox" name="accepts_money" defaultChecked={project.accepts_money ?? false} />Recebe dinheiro</label>
              <div className="two">
                <label>Chave Pix da instituição<input name="pix_key" defaultValue={project.pix_key ?? ""} /></label>
                <label>Link de doação<input name="donation_url" type="url" defaultValue={project.donation_url ?? ""} placeholder="https://" /></label>
              </div>
            </>
          )}
          <div className="two">
            <label>Responsável<input name="contact_name" defaultValue={contact?.contact_name} required /></label>
            <label>WhatsApp do responsável<input name="contact_whatsapp" type="tel" defaultValue={contact ? showWhatsapp(contact.whatsapp) : ""} required /></label>
          </div>
          <label>Aprovação das vagas <small>É o padrão das próximas datas. Dá para mudar em cada uma.</small>
            <select name="approval" defaultValue={project.approval ?? "auto"}><ApprovalOptions /></select>
          </label>
          <label>Situação
            <select name="status" defaultValue={project.status ?? "draft"}>
              <option value="draft">Rascunho: só a curadoria vê</option>
              <option value="published">Publicado</option>
              <option value="archived">Inativo: fora do ar</option>
            </select>
          </label>
        </ActionForm>
      </div>
      {!isNew && (
        <section className="stack">
          <h2>Datas</h2>
          <div>
            {upcoming.length === 0 && <p className="muted">Nenhuma data marcada.</p>}
            {upcoming.map((e) => (
              <div key={e.id} className="item">
                <h3>{dateLong(e.starts_at)}</h3>
                <p className="small">{e.location}. {APPROVALS[e.approval]}{e.capacity && `, ${plural(e.capacity, "vaga", "vagas")}`}.</p>
                <People list={of(e)} />
                {e.approval === "institution" && e.event_links && <div><CopyButton text={`${origin}/c/${e.event_links.token}`} label="Copiar link da instituição" /></div>}
                <ActionForm inline variant="quiet" action={cancelEvent} label="Cancelar data" confirm="Cancelar para todos" fields={{ event: e.id }} />
              </div>
            ))}
          </div>
          <div className="box">
            <h3>Nova data</h3>
            <ActionForm action={addEvent} label="Incluir data" fields={{ project: id }}>
              <label>Dia e hora<input name="starts_at" type="datetime-local" required /></label>
              <label>Local<input name="location" maxLength={200} required /></label>
              <label>Observações<input name="notes" maxLength={300} placeholder="O que levar, a que horas chegar" /></label>
              <label>Aprovação das vagas<select name="approval" defaultValue={project.approval}><ApprovalOptions /></select></label>
              <label>Número de vagas <small>Opcional. Só vale quando alguém confirma as pessoas.</small><input name="capacity" type="number" min={1} inputMode="numeric" /></label>
            </ActionForm>
          </div>
        </section>
      )}
      {interested.length > 0 && <section className="stack"><h2>Interessados sem data</h2><People list={interested} /></section>}
      {past.length > 0 && (
        <section className="stack">
          <h2>Datas que já passaram</h2>
          <div>{past.map((e) => <div key={e.id} className="item"><h3>{dateLong(e.starts_at)}</h3><People list={of(e)} /></div>)}</div>
        </section>
      )}
    </div>
  );
}

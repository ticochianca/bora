import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusTag } from "@/components/bits";
import { ActionForm, CopyButton, PhotoField } from "@/components/form";
import { addEvent, cancelEvent, curatorAnswer, saveProject, updateEvent } from "@/lib/actions";
import { APPROVALS, CAUSES, CITIES, dateLong, dateRange, MONEY, plural, showWhatsapp, toLocalInput, toLocalTime, whatsappLink, type EventRow, type Project, type SignupStatus } from "@/lib/shared";
import { db, requireCurator } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Editar projeto" };

type Signup = {
  id: string; event_id: string | null; status: SignupStatus; companions: number; attended: boolean | null;
  profiles: { name: string; whatsapp: string };
};
type EventWithLink = EventRow & { event_links: { token: string } | null };

const ApprovalOptions = () => Object.entries(APPROVALS).map(([k, v]) => <option key={k} value={k}>{v}</option>);

function People({ list, canAnswer = false, over }: { list: Signup[]; canAnswer?: boolean; over?: (s: Signup) => string | undefined }) {
  if (!list.length) return <p className="small muted">Ninguém ainda.</p>;
  return (
    <div>
      {list.map((s) => (
        <div key={s.id} className="row between" style={{ paddingBlock: ".35rem" }}>
          <span>{s.profiles.name}{s.companions > 0 && ` +${s.companions}`}, <a className="tap" href={whatsappLink(s.profiles.whatsapp)} target="_blank" rel="noreferrer">{showWhatsapp(s.profiles.whatsapp)}</a></span>
          <span className="row">
            {s.attended === null ? <StatusTag status={s.status} /> : <span className={`tag ${s.attended ? "confirmed" : ""}`}>{s.attended ? "Foi" : "Não foi"}</span>}
            {(s.status === "pending" || s.status === "declined") && s.attended === null && canAnswer && <ActionForm inline variant="alt small" action={curatorAnswer} label="Confirmar" about={s.profiles.name} confirm={over?.(s)} fields={{ signup: s.id, accept: "1" }} />}
            {(s.status === "pending" || s.status === "confirmed") && s.attended === null && canAnswer && <ActionForm inline variant="quiet" action={curatorAnswer} label="Recusar" about={s.profiles.name} confirm="Recusar mesmo" fields={{ signup: s.id, accept: "0" }} />}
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
      supabase.from("events").select("*, event_links (token)").eq("project_id", id).order("starts_at").returns<EventWithLink[]>(),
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
  const upcoming = events.filter((e) => e.starts_at > now && !e.cancelled_at);
  const cancelled = events.filter((e) => e.starts_at > now && e.cancelled_at);
  const past = events.filter((e) => e.starts_at <= now && !e.cancelled_at).reverse();
  const interested = signups.filter((s) => !s.event_id);
  const of = (e: EventRow) => signups.filter((s) => s.event_id === e.id);
  /** Aviso para quando confirmar mais uma pessoa passa do número de vagas. */
  const passes = (e: EventRow, s: Signup) => {
    const total = of(e).filter((x) => x.status === "confirmed").reduce((n, x) => n + 1 + x.companions, 1 + s.companions);
    return e.capacity && total > e.capacity ? `Passa do limite: ${total} de ${e.capacity}. Confirmar` : undefined;
  };
  const toWarn = (e: EventRow) => of(e).filter((s) => s.status === "pending" || s.status === "confirmed");

  const projectForm = (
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
  );

  return (
    <div className="stack-lg" style={{ width: "100%", maxWidth: 680 }}>
      <div className="stack">
        <p><Link className="tap" href="/curadoria/projetos">Todos os projetos</Link></p>
        <h1>{isNew ? "Novo projeto" : project.name}</h1>
        {!isNew && <p><Link className="tap" href={`/p/${project.slug}`}>Ver página</Link></p>}
      </div>
      {!isNew && (
        <section className="stack">
          <h2>Datas</h2>
          <div>
            {upcoming.length === 0 && <p className="muted">Nenhuma data marcada.</p>}
            {upcoming.map((e) => (
              <div key={e.id} className="item">
                <h3 className="date">{dateRange(e)}</h3>
                <p className="small">{e.location}. {APPROVALS[e.approval]}{e.capacity && `, ${plural(e.capacity, "vaga", "vagas")}`}.</p>
                <People list={of(e)} canAnswer over={(s) => passes(e, s)} />
                <details>
                  <summary className="fold">Editar data</summary>
                  <ActionForm action={updateEvent} label="Salvar data" about={dateLong(e.starts_at)} fields={{ event: e.id }}>
                    <div className="two">
                      <label>Dia e hora<input name="starts_at" type="datetime-local" defaultValue={toLocalInput(e.starts_at)} required /></label>
                      <label>Até que horas (opcional)<input name="ends_at" type="time" defaultValue={e.ends_at ? toLocalTime(e.ends_at) : ""} /></label>
                    </div>
                    <label>Local<input name="location" maxLength={200} defaultValue={e.location} required /></label>
                    <label>Observações<input name="notes" maxLength={300} defaultValue={e.notes} /></label>
                  </ActionForm>
                </details>
                {e.event_links && <div><CopyButton text={`${origin}/c/${e.event_links.token}`} label="Copiar link da instituição" /></div>}
                <ActionForm inline variant="quiet" action={cancelEvent} label="Cancelar data" about={dateLong(e.starts_at)} confirm="Cancelar para todos" fields={{ event: e.id }} />
                {toWarn(e).length > 0 && <p className="small muted">Se cancelar, o site não avisa {plural(toWarn(e).length, "a pessoa inscrita", "pessoas inscritas").replace(/^1 /, "")}. A lista para avisar pelo WhatsApp aparece logo abaixo.</p>}
              </div>
            ))}
          </div>
          {cancelled.length > 0 && (
            <div className="box warm">
              <h3>Datas canceladas</h3>
              <div>
                {cancelled.map((e) => (
                  <div key={e.id} className="item">
                    <p><strong className="date">{dateLong(e.starts_at)}</strong><br /><span className="small">{e.location}</span></p>
                    {toWarn(e).length === 0 ? <p className="small muted">Ninguém estava inscrito.</p> : (
                      <>
                        <p className="small">Avise quem estava inscrito:</p>
                        <div className="row">
                          {toWarn(e).map((s) => (
                            <a key={s.id} className="btn alt small" target="_blank" rel="noreferrer"
                              href={whatsappLink(s.profiles.whatsapp, `Oi, ${s.profiles.name}! Aqui é da curadoria do Dar a Mão. A data de ${dateLong(e.starts_at)} no projeto ${project.name} foi cancelada, então não precisa ir. Obrigado por querer ajudar!`)}>
                              Avisar {s.profiles.name}
                            </a>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="box">
            <h3>Nova data</h3>
            <ActionForm action={addEvent} label="Incluir data" after="clear" fields={{ project: id }}>
              <div className="two">
                <label>Dia e hora<input name="starts_at" type="datetime-local" required /></label>
                <label>Até que horas (opcional)<input name="ends_at" type="time" /></label>
              </div>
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
          <div>{past.map((e) => <div key={e.id} className="item"><h3 className="date">{dateLong(e.starts_at)}</h3><People list={of(e)} /></div>)}</div>
        </section>
      )}
      {isNew ? projectForm : (
        <details>
          <summary className="fold">Dados do projeto: nome, texto, foto e situação</summary>
          {projectForm}
        </details>
      )}
    </div>
  );
}

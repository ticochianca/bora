import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ActionForm, CopyButton } from "@/components/form";
import { curatorAnswer, markNotified } from "@/lib/actions";
import { dateLong, dateShort, plural, showWhatsapp, whatsappLink, type Approval, type Project, type ProjectStats } from "@/lib/shared";
import { db, requireCurator } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Curadoria" };

type Notice = { id: string; notified_at: string | null; notified_by: string | null };

type Pending = Notice & {
 companions: number; created_at: string;
  profiles: { name: string; whatsapp: string };
  events: { id: string; starts_at: string; approval: Approval; event_links: { token: string } | null };
  projects: { name: string; project_contacts: { contact_name: string; whatsapp: string } | null };
};

type Going = Notice & {
 companions: number; status: "confirmed" | "interest";
  profiles: { name: string; whatsapp: string };
  events: { id: string; starts_at: string; approval: Approval; cancelled_at: string | null; event_links: { token: string } | null } | null;
  projects: { id: string; name: string; status: string; project_contacts: { contact_name: string; whatsapp: string } | null };
};

const who = (s: { companions: number; profiles: { name: string } }) => s.profiles.name + (s.companions ? ` e mais ${s.companions}` : "");

/** Mostra quem já avisou a instituição, ou o botão para registrar o aviso. */
function Notified({ list }: { list: Notice[] }) {
  const missing = list.filter((s) => !s.notified_at);
  const last = list.filter((s) => s.notified_at).sort((a, b) => b.notified_at!.localeCompare(a.notified_at!))[0];
  return (
    <div className="row">
      {last && <span className="tag confirmed">Avisado por {last.notified_by ?? "alguém da curadoria"}, {dateShort(last.notified_at!)}</span>}
      {last && missing.length > 0 && <span className="tag pending">{plural(missing.length, "pessoa nova", "pessoas novas")} depois disso</span>}
      {missing.length > 0 && <ActionForm inline variant="alt small" action={markNotified} label="Marcar como avisado" fields={{ signups: missing.map((s) => s.id).join(",") }} />}
    </div>
  );
}

export default async function CuratorPage() {
  await requireCurator();
  const supabase = await db();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const [pending, projects, people, stats, waiting, joined] = await Promise.all([
    supabase.from("signups")
      .select("id, companions, created_at, notified_at, notified_by, profiles (name, whatsapp), events!inner (id, starts_at, approval, cancelled_at, event_links (token)), projects (name, project_contacts (contact_name, whatsapp))")
      .eq("status", "pending").gt("events.starts_at", new Date().toISOString()).is("events.cancelled_at", null)
      .order("created_at").returns<Pending[]>(),
    supabase.from("projects").select("id, status, is_example").returns<Pick<Project, "id" | "status" | "is_example">[]>(),
    supabase.from("profiles").select("id", { count: "exact", head: true }).not("adult_confirmed_at", "is", null),
    supabase.rpc("project_stats"),
    supabase.from("applications").select("id", { count: "exact", head: true }).eq("status", "analyzing"),
    supabase.from("signups")
      .select("id, companions, status, notified_at, notified_by, profiles (name, whatsapp), events (id, starts_at, approval, cancelled_at, event_links (token)), projects!inner (id, name, status, project_contacts (contact_name, whatsapp))")
      .in("status", ["confirmed", "interest"]).is("attended", null).eq("projects.status", "published")
      .order("created_at").returns<Going[]>(),
  ]);
  const real = new Set((projects.data ?? []).filter((p) => p.status === "published" && !p.is_example).map((p) => p.id));
  const participations = ((stats.data ?? []) as ProjectStats[])
    .filter((s) => real.has(s.project_id)).reduce((n, s) => n + Number(s.participants), 0);
  // Página dinâmica: a hora do pedido é a referência para os atrasos.
  const now = new Date().getTime();

  const requests = [...Map.groupBy(pending.data ?? [], (s) => s.events.id)];
  // Quem entrou sem passar pela instituição: ela só fica sabendo se alguém avisar.
  const unseen = (joined.data ?? []).filter((s) => s.status === "interest"
    || (s.events && s.events.approval !== "institution" && !s.events.cancelled_at && Date.parse(s.events.starts_at) > now));
  const groups = [...Map.groupBy(unseen, (s) => s.events?.id ?? s.projects.id)]
    // Primeiro o que ainda falta avisar, depois a data mais próxima.
    .sort(([, a], [, b]) => Number(a.every((s) => s.notified_at)) - Number(b.every((s) => s.notified_at)) || (a[0].events?.starts_at ?? "9").localeCompare(b[0].events?.starts_at ?? "9"));

  return (
    <div className="stack-lg">
      <div className="stack">
        <h1>Pendências</h1>
        <p className="muted">Meta do primeiro mês, sem contar os projetos de exemplo:</p>
        <p className="stats"><span>{people.count ?? 0} de 20 pessoas</span><span>{real.size} de 5 projetos</span><span>{participations} de 10 participações</span></p>
      </div>

      <section className="stack">
        <h2>Vagas aguardando confirmação</h2>
        {!pending.data?.length && <p className="muted">Nada pendente.</p>}
        <div>
          {requests.map(([key, list]) => {
            const { events: event, projects: project } = list[0];
            const hours = Math.floor((now - Date.parse(list[0].created_at)) / 36e5);
            const byInstitution = event.approval === "institution";
            const contact = byInstitution ? project.project_contacts : null;
            const names = list.map(who).join("; ");
            const message = `Oi, ${contact?.contact_name}! ${hours >= 24 ? "Passando para lembrar: " : ""}${plural(list.length, "pessoa quer", "pessoas querem")} ajudar no projeto ${project.name}, ${dateLong(event.starts_at)}: ${names}. Confirme ou recuse por aqui, sem precisar de conta: ${origin}/c/${event.event_links?.token}`;
            return (
              <div key={key} className="item">
                <h3>{project.name}</h3>
                <p className="date">{dateLong(event.starts_at)}</p>
                <p>
                  <span className={`tag ${hours >= 48 ? "late" : "pending"}`}>
                    {hours < 1 ? "Chegou agora" : `Esperando há ${plural(hours, "hora", "horas")}`}{!byInstitution ? ": a decisão é da curadoria" : hours >= 48 ? ": decida por aqui" : hours >= 24 ? ": hora de lembrar" : ""}
                  </span>
                </p>
                {contact && (
                  <>
                    <div className="row">
                      <a className="btn" href={whatsappLink(contact.whatsapp, message)} target="_blank" rel="noreferrer">{hours >= 24 ? "Lembrar" : "Avisar"} {contact.contact_name}</a>
                      <CopyButton text={message} label="Copiar mensagem" />
                    </div>
                    <Notified list={list} />
                  </>
                )}
                {list.map((s) => (
                  <div key={s.id} className="row between">
                    <strong>{who(s)}</strong>
                    <span className="row">
                      <ActionForm inline variant={byInstitution ? "alt small" : "small"} action={curatorAnswer} label="Confirmar vaga" about={s.profiles.name} fields={{ signup: s.id, accept: "1" }} />
                      <ActionForm inline variant="quiet" action={curatorAnswer} label="Recusar" about={s.profiles.name} confirm="Recusar mesmo" fields={{ signup: s.id, accept: "0" }} />
                    </span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      <section className="stack">
        <h2>Para a instituição saber</h2>
        <p className="muted">Inscrições automáticas, vagas que a curadoria confirmou e interesses. A instituição não recebe aviso do site.</p>
        {groups.length === 0 && <p className="muted">Ninguém por enquanto.</p>}
        <div>
          {groups.map(([key, list]) => {
            const { events: event, projects: project } = list[0];
            const contact = project.project_contacts;
            const names = list.map(who);
            const message = event
              ? `Oi, ${contact?.contact_name}! Pelo Dar a Mão, vão ajudar no projeto ${project.name}, ${dateLong(event.starts_at)}: ${names.join("; ")}. A lista atualizada, com os contatos, fica aqui, sem precisar de conta: ${origin}/c/${event.event_links?.token}`
              : `Oi, ${contact?.contact_name}! Pelo Dar a Mão, têm interesse em ajudar no projeto ${project.name}: ${list.map((s, i) => `${names[i]}, ${showWhatsapp(s.profiles.whatsapp)}`).join("; ")}. Pode combinar o melhor dia direto?`;
            return (
              <div key={key} className="item">
                <h3>{project.name}</h3>
                <p>{event ? <span className="date">{dateLong(event.starts_at)}</span> : "Interesse, sem data marcada"}<br />{names.join("; ")}</p>
                <div className="row">
                  {contact && <a className="btn" href={whatsappLink(contact.whatsapp, message)} target="_blank" rel="noreferrer">Avisar {contact.contact_name}</a>}
                  <CopyButton text={message} label="Copiar mensagem" />
                </div>
                <Notified list={list} />
              </div>
            );
          })}
        </div>
      </section>

      <section className="stack">
        <h2>Instituições em análise</h2>
        {waiting.count
          ? <p><Link href="/curadoria/instituicoes">{plural(waiting.count, "pedido", "pedidos")} para analisar</Link></p>
          : <p className="muted">Nenhum pedido em análise.</p>}
      </section>
    </div>
  );
}

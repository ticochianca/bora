import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ActionForm, CopyButton } from "@/components/form";
import { curatorAnswer, decideApplication, toggleStory } from "@/lib/actions";
import { dateLong, dayMonth, plural, showWhatsapp, whatsappLink, type Project } from "@/lib/shared";
import { db, requireCurator } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Curadoria" };

type Pending = {
  id: string; companions: number; created_at: string;
  profiles: { name: string; whatsapp: string };
  events: { id: string; starts_at: string; event_links: { token: string } | null };
  projects: { name: string; project_contacts: { contact_name: string; whatsapp: string } | null };
};
type Application = {
  id: string; name: string; what: string; city: string; neighborhood: string; contact_name: string;
  contact_whatsapp: string; instagram: string | null; status: "analyzing" | "approved" | "rejected"; created_at: string;
};
type Story = { id: string; body: string; created_at: string; removed_at: string | null; projects: { name: string }; profiles: { name: string } };
const APP_STATUS = { analyzing: "Em análise", approved: "Aprovado", rejected: "Recusado" };
const PROJECT_STATUS = { draft: "Rascunho", published: "Publicado", archived: "Arquivado" };

export default async function CuratorPage() {
  await requireCurator();
  const supabase = await db();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const [pending, projects, applications, stories, people, stats] = await Promise.all([
    supabase.from("signups")
      .select("id, companions, created_at, profiles (name, whatsapp), events!inner (id, starts_at, cancelled_at, event_links (token)), projects (name, project_contacts (contact_name, whatsapp))")
      .eq("status", "pending").gt("events.starts_at", new Date().toISOString()).is("events.cancelled_at", null)
      .order("created_at").returns<Pending[]>(),
    supabase.from("projects").select("*").order("name").returns<Project[]>(),
    supabase.from("applications").select("*").order("created_at", { ascending: false }).returns<Application[]>(),
    supabase.from("stories").select("id, body, created_at, removed_at, projects (name), profiles (name)").order("created_at", { ascending: false }).limit(20).returns<Story[]>(),
    supabase.from("profiles").select("id", { count: "exact", head: true }).not("adult_confirmed_at", "is", null),
    supabase.rpc("project_stats"),
  ]);
  const real = new Set((projects.data ?? []).filter((p) => p.status === "published" && !p.is_example).map((p) => p.id));
  const participations = ((stats.data ?? []) as { project_id: string; participants: number }[])
    .filter((s) => real.has(s.project_id)).reduce((n, s) => n + s.participants, 0);
  // Página dinâmica: a hora do pedido é a referência para os atrasos.
  const now = new Date().getTime();

  return (
    <div className="wrap page stack-lg">
      <div className="stack">
        <h1>Curadoria</h1>
        <p className="stats"><span>{people.count ?? 0} de 20 pessoas</span><span>{real.size} de 5 projetos</span><span>{participations} de 10 participações</span></p>
      </div>

      <section className="stack">
        <h2>Vagas aguardando confirmação</h2>
        {!pending.data?.length && <p className="muted">Nada pendente.</p>}
        <div>
          {pending.data?.map((s) => {
            const hours = Math.floor((now - Date.parse(s.created_at)) / 36e5);
            const contact = s.projects.project_contacts;
            const link = `${origin}/c/${s.events.event_links?.token}`;
            const person = s.profiles.name + (s.companions ? ` e mais ${s.companions}` : "");
            const message = `Oi, ${contact?.contact_name}! ${hours >= 24 ? "Passando para lembrar: " : ""}${person} quer ajudar no projeto ${s.projects.name}, ${dateLong(s.events.starts_at)}. Confirme ou recuse por aqui, sem precisar de conta: ${link}`;
            return (
              <div key={s.id} className="item">
                <h3>{person}</h3>
                <p>{s.projects.name}, {dateLong(s.events.starts_at)}</p>
                <p>
                  <span className={`tag ${hours >= 48 ? "late" : "pending"}`}>
                    {hours < 1 ? "Chegou agora" : `Esperando há ${plural(hours, "hora", "horas")}`}{hours >= 48 ? ": decida por aqui" : hours >= 24 ? ": hora de lembrar" : ""}
                  </span>
                </p>
                <div className="row">
                  {contact && <a className="btn" href={whatsappLink(contact.whatsapp, message)} target="_blank" rel="noreferrer">{hours >= 24 ? "Lembrar" : "Avisar"} {contact.contact_name}</a>}
                  <CopyButton text={message} label="Copiar mensagem" />
                  <ActionForm inline variant="alt" action={curatorAnswer} label="Confirmar vaga" fields={{ signup: s.id, accept: "1" }} />
                  <ActionForm inline variant="quiet" action={curatorAnswer} label="Recusar" confirm="Recusar mesmo" fields={{ signup: s.id, accept: "0" }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="stack">
        <div className="row between"><h2>Projetos</h2><Link className="btn" href="/curadoria/projetos/novo">Novo projeto</Link></div>
        <div>
          {projects.data?.map((p) => (
            <div key={p.id} className="item row between" style={{ display: "flex" }}>
              <h3><Link href={`/curadoria/projetos/${p.id}`}>{p.name}</Link></h3>
              <span className="row">{p.is_example && <span className="tag">Exemplo</span>}<span className={`tag ${p.status === "published" ? "confirmed" : ""}`}>{PROJECT_STATUS[p.status]}</span></span>
            </div>
          ))}
        </div>
      </section>

      <section className="stack">
        <h2>Instituições que querem entrar</h2>
        {!applications.data?.length && <p className="muted">Nenhum pedido ainda. Compartilhe a página <Link href="/aplicar">Inscreva seu projeto</Link>.</p>}
        <div>
          {applications.data?.map((a) => (
            <div key={a.id} className="item">
              <div className="row between"><h3>{a.name}</h3><span className="tag">{APP_STATUS[a.status]}</span></div>
              <p className="pre">{a.what}</p>
              <p className="small muted">{a.neighborhood}, {a.city}. Pedido de {dayMonth(a.created_at)}.<br />{a.contact_name}, <a href={whatsappLink(a.contact_whatsapp)} target="_blank" rel="noreferrer">{showWhatsapp(a.contact_whatsapp)}</a>{a.instagram && `, Instagram ${a.instagram}`}</p>
              <div className="row">
                {a.status !== "approved" && <ActionForm inline variant="alt" action={decideApplication} label="Aprovar" fields={{ application: a.id, status: "approved" }} />}
                {a.status !== "rejected" && <ActionForm inline variant="quiet" action={decideApplication} label="Recusar" fields={{ application: a.id, status: "rejected" }} />}
                {a.status !== "analyzing" && <ActionForm inline variant="quiet" action={decideApplication} label="Voltar para análise" fields={{ application: a.id, status: "analyzing" }} />}
                {a.status === "approved" && <Link href={`/curadoria/projetos/novo?pedido=${a.id}`}>Criar projeto com estes dados</Link>}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="stack">
        <h2>Relatos recentes</h2>
        {!stories.data?.length && <p className="muted">Nenhum relato ainda.</p>}
        <div>
          {stories.data?.map((s) => (
            <div key={s.id} className="item">
              <p className="small muted">{s.profiles.name}, {s.projects.name}, {dayMonth(s.created_at)}</p>
              <p className="pre">{s.body}</p>
              <ActionForm inline variant="quiet" action={toggleStory} label={s.removed_at ? "Publicar de novo" : "Remover da página"} fields={{ story: s.id, remove: s.removed_at ? "0" : "1" }} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ActionForm, CopyButton } from "@/components/form";
import { curatorAnswer } from "@/lib/actions";
import { dateLong, plural, whatsappLink, type Approval, type Project, type ProjectStats } from "@/lib/shared";
import { db, requireCurator } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Curadoria" };

type Pending = {
  id: string; companions: number; created_at: string;
  profiles: { name: string; whatsapp: string };
  events: { id: string; starts_at: string; approval: Approval; event_links: { token: string } | null };
  projects: { name: string; project_contacts: { contact_name: string; whatsapp: string } | null };
};

export default async function CuratorPage() {
  await requireCurator();
  const supabase = await db();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const [pending, projects, people, stats, waiting] = await Promise.all([
    supabase.from("signups")
      .select("id, companions, created_at, profiles (name, whatsapp), events!inner (id, starts_at, approval, cancelled_at, event_links (token)), projects (name, project_contacts (contact_name, whatsapp))")
      .eq("status", "pending").gt("events.starts_at", new Date().toISOString()).is("events.cancelled_at", null)
      .order("created_at").returns<Pending[]>(),
    supabase.from("projects").select("id, status, is_example").returns<Pick<Project, "id" | "status" | "is_example">[]>(),
    supabase.from("profiles").select("id", { count: "exact", head: true }).not("adult_confirmed_at", "is", null),
    supabase.rpc("project_stats"),
    supabase.from("applications").select("id", { count: "exact", head: true }).eq("status", "analyzing"),
  ]);
  const real = new Set((projects.data ?? []).filter((p) => p.status === "published" && !p.is_example).map((p) => p.id));
  const participations = ((stats.data ?? []) as ProjectStats[])
    .filter((s) => real.has(s.project_id)).reduce((n, s) => n + Number(s.participants), 0);
  // Página dinâmica: a hora do pedido é a referência para os atrasos.
  const now = new Date().getTime();

  return (
    <div className="stack-lg">
      <div className="stack">
        <h1>Pendências</h1>
        <p className="stats"><span>{people.count ?? 0} de 20 pessoas</span><span>{real.size} de 5 projetos</span><span>{participations} de 10 participações</span></p>
      </div>

      <section className="stack">
        <h2>Vagas aguardando confirmação</h2>
        {!pending.data?.length && <p className="muted">Nada pendente.</p>}
        <div>
          {pending.data?.map((s) => {
            const hours = Math.floor((now - Date.parse(s.created_at)) / 36e5);
            const byInstitution = s.events.approval === "institution";
            const contact = byInstitution ? s.projects.project_contacts : null;
            const link = `${origin}/c/${s.events.event_links?.token}`;
            const person = s.profiles.name + (s.companions ? ` e mais ${s.companions}` : "");
            const message = `Oi, ${contact?.contact_name}! ${hours >= 24 ? "Passando para lembrar: " : ""}${person} quer ajudar no projeto ${s.projects.name}, ${dateLong(s.events.starts_at)}. Confirme ou recuse por aqui, sem precisar de conta: ${link}`;
            return (
              <div key={s.id} className="item">
                <h3>{person}</h3>
                <p>{s.projects.name}, {dateLong(s.events.starts_at)}</p>
                <p>
                  <span className={`tag ${hours >= 48 ? "late" : "pending"}`}>
                    {hours < 1 ? "Chegou agora" : `Esperando há ${plural(hours, "hora", "horas")}`}{!byInstitution ? ": a decisão é da curadoria" : hours >= 48 ? ": decida por aqui" : hours >= 24 ? ": hora de lembrar" : ""}
                  </span>
                </p>
                <div className="row">
                  {contact && <a className="btn" href={whatsappLink(contact.whatsapp, message)} target="_blank" rel="noreferrer">{hours >= 24 ? "Lembrar" : "Avisar"} {contact.contact_name}</a>}
                  {contact && <CopyButton text={message} label="Copiar mensagem" />}
                  <ActionForm inline variant={byInstitution ? "alt" : ""} action={curatorAnswer} label="Confirmar vaga" fields={{ signup: s.id, accept: "1" }} />
                  <ActionForm inline variant="quiet" action={curatorAnswer} label="Recusar" confirm="Recusar mesmo" fields={{ signup: s.id, accept: "0" }} />
                </div>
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

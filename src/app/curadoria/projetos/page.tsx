import type { Metadata } from "next";
import Link from "next/link";
import { Stars } from "@/components/bits";
import { ActionForm } from "@/components/form";
import { setProjectStatus } from "@/lib/actions";
import { CAUSES, dateShort, MONEY, plural, PROJECT_STATUS, type Project, type ProjectStats, type ProjectStatus } from "@/lib/shared";
import { db, requireCurator } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Projetos" };

const VACANCIES = { auto: "Vagas sem limite, aprovação automática", institution: "Vagas confirmadas pela instituição", curator: "Vagas confirmadas pela curadoria" };
const ORDER: ProjectStatus[] = ["published", "draft", "archived"];
const GROUPS: Record<ProjectStatus, string> = { published: "No ar", draft: "Rascunhos", archived: "Inativos" };

export default async function ProjectsPage() {
  await requireCurator();
  const supabase = await db();
  const [{ data: projects }, { data: stats }] = await Promise.all([
    supabase.from("projects").select("*").order("name").returns<Project[]>(),
    supabase.rpc("project_stats"),
  ]);
  const byId = new Map((stats as ProjectStats[] | null)?.map((s) => [s.project_id, s]));

  return (
    <div className="stack-lg">
      <div className="row between"><h1>Projetos</h1><Link className="btn" href="/curadoria/projetos/novo">Novo projeto</Link></div>
      {ORDER.map((status) => {
        const list = projects?.filter((p) => p.status === status) ?? [];
        if (!list.length) return null;
        return (
          <section key={status} className="stack">
            <h2>{GROUPS[status]} ({list.length})</h2>
            <div>
              {list.map((p) => {
                const s = byId.get(p.id);
                return (
                  <div key={p.id} className="item">
                    <div className="title-row">
                      <h3><Link href={`/curadoria/projetos/${p.id}`}>{p.name}</Link></h3>
                      {status === "published" && <Stars stats={s} />}
                    </div>
                    <p className="small muted">
                      {CAUSES[p.cause]}, {p.city}. {p.accepts_time ? `${VACANCIES[p.approval]}.` : MONEY ? "Só recebe dinheiro." : "Só recebe dinheiro, por isso está oculto no site."}
                      {status === "published" && ` ${s?.next_date ? `Próxima data: ${dateShort(s.next_date)}.` : "Sem data marcada."}`}
                      {Number(s?.participants) > 0 && ` ${plural(Number(s!.participants), "participação", "participações")}.`}
                    </p>
                    <div className="row">
                      {p.is_example && <span className="tag">Exemplo</span>}
                      <span className={`tag ${status === "published" ? "confirmed" : ""}`}>{PROJECT_STATUS[status]}</span>
                      <Link className="btn alt small" href={`/curadoria/projetos/${p.id}`} aria-label={`Editar: ${p.name}`}>Editar</Link>
                      {status === "published"
                        ? <ActionForm inline variant="quiet" action={setProjectStatus} label="Inativar" about={p.name} confirm="Inativar mesmo" fields={{ project: p.id, status: "archived" }} />
                        : <ActionForm inline variant="small" action={setProjectStatus} label={status === "draft" ? "Publicar" : "Reativar"} fields={{ project: p.id, status: "published" }} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      <p className="small muted">Um projeto inativo sai do site, mas o histórico de quem participou continua guardado.</p>
    </div>
  );
}

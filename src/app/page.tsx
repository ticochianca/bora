import Link from "next/link";
import { Cover, Stars } from "@/components/bits";
import { HelpHands } from "@/components/clasp";
import { Filters } from "@/components/filters";
import { CAUSES, CITIES, dateParts, type Project, type ProjectStats } from "@/lib/shared";
import { db } from "@/lib/supabase-server";

export default async function Home({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : "");
  const [ajuda, causa, cidade] = [one("ajuda"), one("causa"), one("cidade")];

  const supabase = await db();
  let query = supabase.from("projects").select("*").eq("status", "published");
  if (ajuda === "tempo") query = query.eq("accepts_time", true);
  if (ajuda === "dinheiro") query = query.eq("accepts_money", true);
  if (causa in CAUSES) query = query.eq("cause", causa);
  if (CITIES.includes(cidade)) query = query.eq("city", cidade);
  const [{ data, error }, { data: statRows }] = await Promise.all([query, supabase.rpc("project_stats")]);
  if (error) throw new Error("Falha ao carregar projetos");

  const stats = new Map((statRows as ProjectStats[] | null)?.map((s) => [s.project_id, s]));
  const time = (p: Project) => { const d = stats.get(p.id)?.next_date; return d ? Date.parse(d) : Infinity; };
  const recs = (p: Project) => stats.get(p.id)?.recommendations ?? 0;
  const projects = (data as Project[]).sort((a, b) =>
    time(a) === time(b) ? recs(b) - recs(a) || a.name.localeCompare(b.name) : time(a) - time(b));
  const filtered = Boolean(ajuda || causa || cidade);

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <h1>Dê a mão a quem já faz o bem perto de você</h1>
            <p>Projetos sociais do Grande Recife, conhecidos de perto pela nossa curadoria.</p>
          </div>
          <HelpHands />
        </div>
      </section>
      <section className="wrap projects" id="projetos" aria-label="Projetos">
        <Filters ajuda={ajuda} causa={causa} cidade={cidade} />
        {projects.length === 0 ? (
          <div className="box stack">
            <h2>{filtered ? "Nenhum projeto com esses filtros" : "Os primeiros projetos estão chegando"}</h2>
            <p>{filtered ? <Link href="/">Ver todos os projetos</Link> : "Conhece algum? Peça para ele se inscrever."}</p>
          </div>
        ) : (
          <ul className="board">
            {projects.map((p) => {
              const s = stats.get(p.id);
              const d = s?.next_date ? dateParts(s.next_date) : null;
              return (
                <li key={p.id}>
                  <Link href={`/p/${p.slug}`}>
                    {d ? (
                      <p className="when">
                        <span className="sr">Próxima data: </span>
                        <strong>{d.day}</strong> <span>{d.month}, {d.weekday}</span>
                      </p>
                    ) : <p className="when open">{p.accepts_time ? "Combine a data" : "Recebe doações"}</p>}
                    <div className="about">
                      <h2>{p.name}</h2>
                      <p>{p.summary}</p>
                      <p className="small muted">{CAUSES[p.cause]}, {p.neighborhood ? `${p.neighborhood}, ` : ""}{p.city}</p>
                      <Stars stats={s} />
                    </div>
                    <Cover project={p} />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className="trust">
        <div className="wrap">
          <h2>Por que você pode confiar</h2>
          <p>Nossa curadoria conhece cada projeto, e quem responde por ele, antes de publicar.</p>
          <p>O dinheiro vai direto para a instituição: o Dar a Mão não recebe nem repassa valores.</p>
          <p>As recomendações vêm de quem tem conta, e mostramos quantos já participaram.</p>
          <p>Faz parte de um projeto social? <Link href="/aplicar">Inscreva seu projeto</Link></p>
        </div>
      </section>
    </>
  );
}

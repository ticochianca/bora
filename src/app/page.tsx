import Link from "next/link";
import { Cover, Stars } from "@/components/bits";
import { HelpHands } from "@/components/clasp";
import { Filters } from "@/components/filters";
import { CAUSES, CITIES, dateParts, MONEY, type Cause, type Project, type ProjectStats } from "@/lib/shared";
import { db } from "@/lib/supabase-server";

export default async function Home({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : "");
  const [ajuda, causa, cidade] = [MONEY ? one("ajuda") : "tempo", one("causa"), one("cidade")];

  const supabase = await db();
  let query = supabase.from("projects").select("*").eq("status", "published");
  if (ajuda === "tempo") query = query.eq("accepts_time", true);
  if (ajuda === "dinheiro") query = query.eq("accepts_money", true);
  if (causa in CAUSES) query = query.eq("cause", causa);
  if (CITIES.includes(cidade)) query = query.eq("city", cidade);
  let every = supabase.from("projects").select("cause, city").eq("status", "published");
  if (!MONEY) every = every.eq("accepts_time", true);
  const [{ data, error }, { data: statRows }, { data: all }] = await Promise.all([query, supabase.rpc("project_stats"), every]);
  if (error) throw new Error("Falha ao carregar projetos");

  const stats = new Map((statRows as ProjectStats[] | null)?.map((s) => [s.project_id, s]));
  const time = (p: Project) => { const d = stats.get(p.id)?.next_date; return d ? Date.parse(d) : Infinity; };
  const recs = (p: Project) => stats.get(p.id)?.recommendations ?? 0;
  const projects = (data as Project[]).sort((a, b) =>
    time(a) === time(b) ? recs(b) - recs(a) || a.name.localeCompare(b.name) : time(a) - time(b));
  const filtered = Boolean((MONEY && ajuda) || causa || cidade);

  return (
    <>
      <section className="hero" aria-label="Apresentação">
        <div className="wrap">
          <div>
            <h1>{MONEY ? "Dê a mão a quem já faz o bem perto de você" : "O primeiro passo é dar a mão"}</h1>
            <p>{MONEY
              ? "Projetos sociais do Grande Recife. Nossa curadoria conhece cada um antes de publicar."
              : "Escolha um projeto social do Grande Recife e doe algumas horas do seu tempo. Uma manhã já é um começo."}</p>
            {!MONEY && <p className="proof">Nossa curadoria conhece cada projeto antes de publicar.</p>}
          </div>
          <HelpHands />
        </div>
      </section>
      <section className="wrap projects" id="projetos" aria-label="Projetos">
        {/* Só oferece filtros que levam a algum projeto. */}
        <Filters causes={[...new Set(all?.map((p) => p.cause as Cause))]} cities={[...new Set(all?.map((p) => p.city as string))]} count={projects.length}
          ajuda={MONEY ? ajuda : ""} causa={causa} cidade={cidade} />
        {projects.length === 0 ? (
          <div className="box stack">
            <h2>{filtered ? "Nenhum projeto com esses filtros" : "Os primeiros projetos estão chegando"}</h2>
            <p>{filtered ? <Link href="/">Ver todos os projetos</Link> : "Conhece algum? Peça para ele se inscrever."}</p>
          </div>
        ) : (
          <div className="grid">
            {projects.map((p) => {
              const s = stats.get(p.id);
              const d = s?.next_date ? dateParts(s.next_date) : null;
              return (
                <Link key={p.id} href={`/p/${p.slug}`} className="card">
                  <Cover project={p} />
                  <div className="body">
                    {d && (
                      <p className="leaf">
                        <span className="sr">Próxima data: </span>
                        <span>{d.weekday}</span> <strong>{d.day}</strong> <span>{d.month}</span>
                      </p>
                    )}
                    <div className="about">
                      <h2>{p.name}</h2>
                      <p>{p.summary}</p>
                      <p className="small muted">{CAUSES[p.cause]}, {p.neighborhood ? `${p.neighborhood}, ` : ""}{p.city}</p>
                      {!d && <p className="small"><strong>{p.accepts_time ? "Combine a sua data" : "Recebe doações"}</strong></p>}
                      <Stars stats={s} />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
      <section className="trust" aria-labelledby="confiar">
        <div className="wrap">
          <h2 id="confiar">Por que você pode confiar</h2>
          <dl>
            <div><dt>Verificado antes de publicar</dt><dd>Nossa curadoria conhece cada projeto e quem responde por ele.</dd></div>
            {MONEY
              ? <div><dt>Doação sem intermediário</dt><dd>O dinheiro vai direto para a instituição. O Dar a Mão não recebe nem repassa valores.</dd></div>
              : <div><dt>Só o seu tempo</dt><dd>O Dar a Mão não pede nem recebe dinheiro. Você ajuda indo, e pode levar alguém junto.</dd></div>}
            <div><dt>Recomendado por gente de verdade</dt><dd>As recomendações vêm de quem tem conta, e mostramos quantos já participaram.</dd></div>
          </dl>
          <p>Faz parte de um projeto social? <Link href="/aplicar">Inscreva seu projeto</Link></p>
        </div>
      </section>
    </>
  );
}

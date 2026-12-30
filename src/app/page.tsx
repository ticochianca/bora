import Link from "next/link";
import { Cover } from "@/components/bits";
import { Clasp } from "@/components/clasp";
import { CAUSES, CITIES, dateShort, plural, type Project } from "@/lib/shared";
import { db } from "@/lib/supabase-server";

type Stats = { project_id: string; recommendations: number; donors: number; participants: number; next_date: string | null };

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

  const stats = new Map((statRows as Stats[] | null)?.map((s) => [s.project_id, s]));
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
            <p>Projetos sociais do Grande Recife para você doar seu tempo ou seu dinheiro.</p>
          </div>
          <Clasp onDark />
        </div>
      </section>
      <section className="trust" aria-label="Por que confiar">
        <ul className="wrap">
          <li><strong>Verificado antes de publicar</strong>Nossa curadoria conhece cada projeto e quem responde por ele.</li>
          <li><strong>Doação sem intermediário</strong>O dinheiro vai direto para a instituição.</li>
          <li><strong>Contado por quem foi</strong>Só recomenda um projeto quem participou ou doou.</li>
        </ul>
      </section>
      <div className="wrap" style={{ paddingBottom: "4rem" }}>
        <form className="filters" aria-label="Filtrar projetos">
          <select name="ajuda" defaultValue={ajuda} aria-label="Como ajudar">
            <option value="">Tempo ou dinheiro</option>
            <option value="tempo">Doar tempo</option>
            <option value="dinheiro">Doar dinheiro</option>
          </select>
          <select name="causa" defaultValue={causa} aria-label="Causa">
            <option value="">Todas as causas</option>
            {Object.entries(CAUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select name="cidade" defaultValue={cidade} aria-label="Cidade">
            <option value="">Todas as cidades</option>
            {CITIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <button className="btn alt">Filtrar</button>
        </form>
        {projects.length === 0 ? (
          <div className="box stack">
            <h2>{filtered ? "Nenhum projeto com esses filtros" : "Os primeiros projetos estão chegando"}</h2>
            <p>{filtered ? <Link href="/">Ver todos os projetos</Link> : "Conhece algum? Peça para ele se inscrever."}</p>
          </div>
        ) : (
          <div className="grid">
            {projects.map((p) => {
              const s = stats.get(p.id);
              return (
                <Link key={p.id} href={`/p/${p.slug}`} className="card">
                  <Cover project={p} />
                  <div className="body">
                    <h2>{p.name}</h2>
                    <p>{p.summary}</p>
                    <p className="small muted">{CAUSES[p.cause]}, {p.neighborhood ? `${p.neighborhood}, ` : ""}{p.city}</p>
                    <p className="foot">
                      {s?.next_date ? `Próxima data: ${dateShort(s.next_date)}` : p.accepts_time ? "Combine a sua data" : "Recebe doações"}
                      {recs(p) > 0 && <><br />{plural(recs(p), "pessoa recomenda", "pessoas recomendam")}</>}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

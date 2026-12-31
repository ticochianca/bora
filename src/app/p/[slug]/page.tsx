import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Avatar, Cover, Stars, StatusTag } from "@/components/bits";
import { ActionForm, CopyButton } from "@/components/form";
import { cancelSignup, join, setDonated, setRecommendation, setSaved } from "@/lib/actions";
import { CAUSES, dateLong, dateRange, dayMonth, mapLink, photoUrl, plural, showWhatsapp, whatsappLink, MONEY, type EventRow, type Project, type ProjectStats, type SignupStatus } from "@/lib/shared";
import { db, getProfile, isReady } from "@/lib/supabase-server";

const load = cache(async (slug: string) => {
  const supabase = await db();
  const { data } = await supabase.from("projects").select("*").eq("slug", slug).maybeSingle();
  return data as Project | null;
});

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const project = await load((await params).slug);
  if (!project) return {};
  return {
    title: project.name,
    description: project.summary,
    openGraph: {
      title: `${project.name} | Dar a Mão`,
      description: project.summary,
      siteName: "Dar a Mão",
      locale: "pt_BR",
      images: [project.photo_path ? photoUrl(project.photo_path) : { url: `/og/${project.cause}.png`, width: 1200, height: 630 }],
    },
  };
}

type Person = { event_id: string; name: string; avatar_path: string | null; avatar_url: string | null; companions: number };
type Story = { id: string; body: string; photo_path: string | null; created_at: string; author: string | null };
type Signup = { id: string; event_id: string | null; status: SignupStatus; attended: boolean | null; companions: number };

const Companions = () => (
  <label>
    Vai levar alguém? <small>Conte filhos e acompanhantes sem conta no Dar a Mão.</small>
    <select name="companions" defaultValue="0">
      <option value="0">Só eu</option>
      {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Eu e mais {n}</option>)}
    </select>
  </label>
);

export default async function ProjectPage({ params }: PageProps<"/p/[slug]">) {
  const { slug } = await params;
  const project = await load(slug);
  if (!project) notFound();
  const here = `/p/${slug}`;
  const [supabase, me] = [await db(), await getProfile()];
  if (!MONEY && !project.accepts_time && !me?.is_curator) notFound();
  const mine = <T,>(table: string, cols: string) =>
    me ? supabase.from(table).select(cols).eq("project_id", project.id).eq("user_id", me.id).returns<T[]>() : { data: [] as T[] };

  const [events, stats, people, stories, signups, donated, recommended, saved, contact, seats] = await Promise.all([
    supabase.from("events").select("*").eq("project_id", project.id)
      .gt("starts_at", new Date().toISOString()).order("starts_at").returns<EventRow[]>(),
    supabase.rpc("project_stats"),
    me ? supabase.rpc("project_people", { p_project: project.id }) : { data: [] },
    supabase.rpc("project_stories", { p_project: project.id }),
    mine<Signup>("signups", "id, event_id, status, attended, companions"),
    mine<{ project_id: string }>("donations", "project_id"),
    mine<{ project_id: string }>("recommendations", "project_id"),
    mine<{ project_id: string }>("saves", "project_id"),
    me ? supabase.from("project_contacts").select("contact_name, whatsapp").eq("project_id", project.id).maybeSingle() : { data: null },
    supabase.rpc("event_seats", { p_project: project.id }),
  ]);

  const s = (stats.data as ProjectStats[] | null)
    ?.find((x) => x.project_id === project.id);
  const active = (signups.data ?? []).filter((x) => x.status !== "cancelled");
  const interest = active.find((x) => !x.event_id && x.attended === null);
  const hasDonated = Boolean(donated.data?.length);
  const doesRecommend = Boolean(recommended.data?.length);
  const isSaved = Boolean(saved.data?.length);
  // Uma data cancelada só aparece para quem estava inscrito nela.
  const dates = (events.data ?? []).filter((e) => !e.cancelled_at || active.some((x) => x.event_id === e.id && x.status !== "declined"));
  const open = dates.filter((e) => !e.cancelled_at);
  // O contato já aparece junto da confirmação; a caixa separada fica para quem participou antes.
  const inPlace = Boolean(interest) || open.some((e) => active.some((x) => x.event_id === e.id && x.status === "confirmed"));
  const showContact = contact.data && !inPlace && active.some((x) => x.status === "interest" || x.status === "confirmed");

  const taken = new Map((seats.data as { event_id: string; taken: number }[] | null)?.map((x) => [x.event_id, Number(x.taken)]));
  const left = (e: EventRow) => e.capacity ? Math.max(0, e.capacity - (taken.get(e.id) ?? 0)) : null;
  // A situação de quem já se inscreveu aparece no topo, no lugar do convite.
  const next = open.map((e) => ({ e, s: active.find((x) => x.event_id === e.id && x.status !== "declined") })).find((x) => x.s);

  // Quem ainda não pode se inscrever vê o próximo passo no lugar do formulário.
  const gate = !me
    ? <Link className="btn wide" href={`/entrar?next=${encodeURIComponent(here)}`}>Entrar para ajudar</Link>
    : !isReady(me)
      ? <Link className="btn wide" href={`/conta?next=${encodeURIComponent(here)}`}>Completar perfil para ajudar</Link>
      : null;

  const whatsapp = (text: string) => contact.data && (
    <a className="btn" target="_blank" rel="noreferrer"
      href={whatsappLink(contact.data.whatsapp, `Oi! Sou ${me!.name} e vim pelo Dar a Mão. ${text}`)}>
      Chamar {contact.data.contact_name} no WhatsApp
    </a>
  );

  return (
    <div className="wrap page project">
      <div className="stack-lg main">
        <div className="stack">
          <p className="small"><Link className="tap" href="/">Todos os projetos</Link></p>
          <Cover project={project} big />
          <div className="title-row"><h1>{project.name}</h1><Stars stats={s} /></div>
          <p className="muted">{CAUSES[project.cause]}, {project.neighborhood ? `${project.neighborhood}, ` : ""}{project.city}</p>
          {project.is_example && <p className="msg note">Projeto fictício, só para mostrar como o Dar a Mão funciona.{MONEY && " Não faça doações."}</p>}
          {project.status !== "published" && <p className="msg error">Só a curadoria vê esta página: o projeto não está publicado.</p>}
          {next && (
            <div className={next.s!.status === "pending" ? "going wait" : "going"}>
              <p><strong>{next.s!.status === "pending" ? "Pedido enviado" : "Você vai!"}</strong> <span className="date">{dateLong(next.e.starts_at)}</span>. <a href="#tempo">Ver detalhes</a></p>
            </div>
          )}
          {!next && interest && <div className="going"><p><strong>Interesse marcado.</strong> <a href="#tempo">Combinar o dia</a></p></div>}
          <div className="row jump">
            {project.accepts_time && !next && !interest && <a className="btn" href="#tempo">Quero ajudar</a>}
            {MONEY && project.accepts_money && <a className={project.accepts_time ? "btn alt" : "btn"} href="#dinheiro">Doar dinheiro</a>}
          </div>
          <p className="pre">{project.summary}{project.description && `\n\n${project.description}`}</p>
          {(Number(s?.participants) > 0 || (MONEY && Number(s?.donors) > 0)) && <p className="stats">
            {Number(s?.participants) > 0 && <span>{plural(s!.participants, "participação", "participações")}</span>}
            {MONEY && Number(s?.donors) > 0 && <span>{plural(s!.donors, "pessoa doou", "pessoas doaram")}</span>}
          </p>}
          {!me && <p className="small"><Link href={`/entrar?next=${encodeURIComponent(here)}`}>Entre</Link> para recomendar este projeto.</p>}
          {me && (
            <div className="row">
              {isReady(me) && (
                <ActionForm inline pressed={doesRecommend} variant={doesRecommend ? "on" : "alt"} action={setRecommendation}
                  label="★ Recomendo" fields={{ project: project.id, on: doesRecommend ? "0" : "1" }} />
              )}
              <ActionForm inline pressed={isSaved} variant={isSaved ? "on" : "alt"} action={setSaved}
                label="Salvar" fields={{ project: project.id, on: isSaved ? "0" : "1" }} />
            </div>
          )}
        </div>

        <section className="stack stories" aria-labelledby="relatos">
          <h2 id="relatos">Como foi para quem já ajudou</h2>
          {!(stories.data as Story[] | null)?.length && <p className="muted">Ninguém contou ainda. Seu relato pode ser o primeiro.</p>}
          <div>
            {(stories.data as Story[] | null)?.map((st) => (
              <article key={st.id} className="item story">
                <p className="small muted"><strong>{st.author ?? "Alguém que participou"}</strong>, {dayMonth(st.created_at)}</p>
                {st.body && <p className="pre">{st.body}</p>}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {st.photo_path && <img src={photoUrl(st.photo_path)} alt="Foto enviada com o relato" loading="lazy" />}
              </article>
            ))}
          </div>
        </section>
      </div>

      <aside className="stack">
        {showContact && contact.data && (
          <section className="box warm">
            <h2>Combine os detalhes</h2>
            <p>{contact.data.contact_name}, {showWhatsapp(contact.data.whatsapp)}</p>
            {whatsapp(`Quero ajudar no projeto ${project.name}.`)}
          </section>
        )}
        {project.accepts_time && (
          <section className="box" id="tempo" aria-labelledby="quando">
            <h2 id="quando">Quando ajudar</h2>
            {!gate && <p className="small muted">Ao participar, seu nome e WhatsApp ficam com a curadoria, que pode passá-los à instituição. Quem tem conta no Dar a Mão vê seu nome em “Quem vai”.</p>}
            <div>
              {dates.map((e) => {
                const mySignup = active.find((x) => x.event_id === e.id);
                if (e.cancelled_at) return (
                  <div key={e.id} className="item">
                    <h3 className="date">{dateLong(e.starts_at)}</h3>
                    <p className="msg error">Esta data foi cancelada. Não precisa ir.</p>
                  </div>
                );
                const going = (people.data as Person[]).filter((p) => p.event_id === e.id);
                return (
                  <div key={e.id} className="item">
                    <h3 className="date">{dateRange(e)}</h3>
                    <p className="small">{e.location}{e.notes && <><br />{e.notes}</>}</p>
                    <p className="links">
                      <a className="tap" href={mapLink(`${e.location}, ${project.city}, PE`)} target="_blank" rel="noreferrer" aria-label={`Ver no mapa: ${e.location}`}>Ver no mapa</a>
                      {active.some((x) => x.event_id === e.id && x.status === "confirmed") && <a className="tap" href={`${here}/agenda?data=${e.id}`}>Pôr na agenda</a>}
                    </p>
                    {e.approval !== "auto" && <p className="small muted">{left(e) === null ? "Vagas limitadas. " : left(e) === 0 ? "Lotado. Seu pedido entra na lista de espera. " : `${left(e) === 1 ? "Resta 1" : `Restam ${left(e)}`} de ${plural(e.capacity!, "vaga", "vagas")}. `}{e.approval === "institution" ? "A instituição" : "A curadoria"} confirma sua inscrição.</p>}
                    {going.length > 0 && (
                      <>
                        <p className="small"><strong>Quem vai</strong></p>
                        <ul className="people">
                          {going.map((p, i) => <li key={i}><Avatar name={p.name} path={p.avatar_path} url={p.avatar_url} />{p.name}{p.companions > 0 && ` +${p.companions}`}</li>)}
                        </ul>
                      </>
                    )}
                    {mySignup?.status === "declined" ? <div><StatusTag status="declined" /></div> : mySignup ? (
                      <div className={mySignup.status === "pending" ? "going wait" : "going"}>
                        {mySignup.status === "pending" ? (
                          <>
                            <strong>Pedido enviado</strong>
                            <p>{e.approval === "institution" ? "A instituição" : "A curadoria"} ainda vai confirmar sua vaga. A resposta aparece aqui e em <Link href="/minhas">Participações</Link>. O site não envia aviso, então volte para conferir.</p>
                          </>
                        ) : (
                          <>
                            <strong>Você vai!</strong>
                            <p>{mySignup.companions > 0 && `Você e mais ${mySignup.companions}. `}{contact.data ? `Conte para ${contact.data.contact_name} que você vai e tire suas dúvidas.` : "Sua presença está confirmada."}</p>
                            {whatsapp(`Vou ajudar no projeto ${project.name}, ${dateLong(e.starts_at)}${mySignup.companions > 0 ? `, com mais ${mySignup.companions}` : ""}.`)}
                          </>
                        )}
                        <ActionForm inline variant="quiet" action={cancelSignup} label={mySignup.status === "pending" ? "Cancelar pedido" : "Não vou mais"} about={dateLong(e.starts_at)} confirm="Cancelar mesmo" fields={{ signup: mySignup.id }} />
                      </div>
                    ) : !gate && <ActionForm action={join} label={left(e) === 0 ? "Entrar na espera" : "Quero ir neste dia"} about={dateLong(e.starts_at)} fields={{ event: e.id }}><Companions /></ActionForm>}
                  </div>
                );
              })}
              <div className="item">
                <h3>{open.length ? "Nenhuma data serve?" : "Sem data marcada"}</h3>
                {interest ? (
                  <div className="going">
                    <strong>Interesse marcado</strong>
                    <p>Agora é com você: combine o melhor dia{contact.data && ` com ${contact.data.contact_name}`}.</p>
                    {whatsapp(`Tenho interesse em ajudar no projeto ${project.name}. Qual dia é melhor?`)}
                    <ActionForm inline variant="quiet" action={cancelSignup} label="Cancelar" confirm="Cancelar mesmo" fields={{ signup: interest.id }} />
                  </div>
                ) : gate ? <p className="small">Marque interesse e combine direto com o responsável.</p> : (
                  <ActionForm action={join} variant="alt" label="Tenho interesse" fields={{ project: project.id }}>
                    <p className="small muted">Você recebe o WhatsApp do responsável e combina direto.</p>
                  </ActionForm>
                )}
              </div>
            </div>
            {gate}
          </section>
        )}
        {MONEY && project.accepts_money && (
          <section className="box" id="dinheiro">
            <h2>Doar dinheiro</h2>
            <p>A doação vai direto para a instituição. O Dar a Mão não recebe nem repassa valores.</p>
            {project.is_example ? <p className="muted">A chave Pix aparece aqui nos projetos de verdade.</p> : (
              <>
                {project.pix_key && <><p className="pix">{project.pix_key}</p><CopyButton text={project.pix_key} label="Copiar chave Pix" /></>}
                {project.donation_url && <a className="btn alt" href={project.donation_url} target="_blank" rel="noreferrer">Abrir página de doação</a>}
              </>
            )}
            {gate ? <p className="small muted">Entre com sua conta para marcar que já doou.</p> : (
              <ActionForm action={setDonated} variant={hasDonated ? "quiet" : "alt"} label={hasDonated ? "Desmarcar doação" : "Já doei"}
                fields={{ project: project.id, on: hasDonated ? "0" : "1" }}>
                {hasDonated && <p className="tag confirmed" style={{ justifySelf: "start" }}>Você doou</p>}
              </ActionForm>
            )}
            <p className="small muted">Só aparece o total de pessoas que doaram, sem nomes nem valores.</p>
          </section>
        )}
      </aside>
    </div>
  );
}

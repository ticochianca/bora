import type { Metadata } from "next";
import { Avatar } from "@/components/bits";
import { ActionForm } from "@/components/form";
import { setCurator } from "@/lib/actions";
import { dayMonth, plural, showWhatsapp, whatsappLink } from "@/lib/shared";
import { db, requireCurator, type Profile } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Pessoas" };

type Person = Profile & { created_at: string; signups: { attended: boolean | null }[] };

export default async function PeoplePage() {
  const me = await requireCurator();
  const { data } = await (await db()).from("profiles")
    .select("id, name, whatsapp, avatar_path, avatar_url, adult_confirmed_at, is_curator, created_at, signups (attended)")
    .order("is_curator", { ascending: false }).order("created_at", { ascending: false }).returns<Person[]>();
  return (
    <section className="stack">
      <h1>Pessoas</h1>
      <p>Para incluir alguém na curadoria, peça que a pessoa entre no site uma vez. Depois ela aparece aqui.</p>
      <div>
        {data?.map((p) => {
          const name = p.name ?? "Cadastro incompleto";
          const went = p.signups.filter((s) => s.attended).length;
          return (
            <div key={p.id} className="item">
              <div className="row"><Avatar name={name} path={p.avatar_path} url={p.avatar_url} /><h3>{name}</h3>{p.is_curator && <span className="tag confirmed">Curadoria</span>}</div>
              <p className="small muted">
                Desde {dayMonth(p.created_at)}. {plural(went, "participação", "participações")}.{" "}
                {p.whatsapp && <a className="tap" href={whatsappLink(p.whatsapp)} target="_blank" rel="noreferrer">{showWhatsapp(p.whatsapp)}</a>}
              </p>
              {p.id === me.id
                ? <p className="small muted">Esta é a sua conta.</p>
                : <ActionForm inline variant={p.is_curator ? "quiet" : "alt small"} action={setCurator}
                    label={p.is_curator ? "Tirar da curadoria" : "Incluir na curadoria"} confirm={p.is_curator ? "Tirar mesmo" : "Dar acesso de curadoria"} about={name}
                    fields={{ user: p.id, on: p.is_curator ? "0" : "1" }} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}

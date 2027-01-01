import type { Metadata } from "next";
import { StatusTag } from "@/components/bits";
import { ActionForm } from "@/components/form";
import { answerRequest } from "@/lib/actions";
import { CONTACT, contactLink, dateLong, plural, showWhatsapp, whatsappLink, type SignupStatus } from "@/lib/shared";
import { db } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Confirmar voluntários", robots: { index: false, follow: false } };

const curators = CONTACT ? <a href={contactLink()}>à curadoria do Dar a Mão</a> : "à curadoria do Dar a Mão";

type Row = {
  project_name: string; starts_at: string; location: string; capacity: number | null; is_open: boolean;
  signup_id: string | null; name: string; whatsapp: string | null; companions: number; status: SignupStatus;
};

export default async function ConfirmPage({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const { data } = await (await db()).rpc("event_requests", { p_token: token });
  const rows = (data ?? []) as Row[];
  if (rows.length === 0)
    return <div className="narrow page stack"><h1>Este link não está mais ativo</h1><p>A data já passou ou o endereço está incompleto. Peça um novo link {curators}.</p></div>;

  const event = rows[0];
  const people = rows.filter((r) => r.signup_id);
  const pending = people.filter((r) => r.status === "pending");
  const answered = people.filter((r) => r.status !== "pending");
  const seats = answered.filter((r) => r.status === "confirmed").reduce((n, r) => n + 1 + r.companions, 0);
  /** Pede um segundo toque quando a confirmação passa do número de vagas. */
  const over = (r: Row) => {
    const total = seats + 1 + r.companions;
    return event.capacity && total > event.capacity ? `Passa do limite: ${total} de ${event.capacity}. Confirmar` : undefined;
  };
  const who = (r: Row) => <h3>{r.name}{r.companions > 0 && ` e mais ${r.companions}`}</h3>;

  return (
    <div className="narrow page stack-lg">
      <div className="stack">
        <h1>Quem quer ajudar</h1>
        <p>O Dar a Mão é um site que apresenta projetos sociais do Grande Recife a quem quer doar tempo. Ao confirmar uma pessoa, o WhatsApp dela aparece aqui para vocês combinarem os detalhes.</p>
        <p><strong>{event.project_name}</strong><br /><span className="date">{dateLong(event.starts_at)}</span><br />{event.location}</p>
        <p>{plural(seats, "pessoa confirmada", "pessoas confirmadas")}{event.capacity && ` de ${plural(event.capacity, "vaga", "vagas")}`}</p>
        {!event.is_open && <p className="msg error">Esta data já começou ou foi cancelada. Não dá mais para responder.</p>}
      </div>
      <section className="stack">
        <h2>Esperando sua resposta</h2>
        {pending.length === 0 && <p className="muted">Ninguém esperando resposta agora. Este link continua valendo até a data.</p>}
        <div>
          {pending.map((r) => (
            <div key={r.signup_id} className="item">
              {who(r)}
              {event.is_open && (
                <div className="row">
                  <ActionForm inline action={answerRequest} label="Confirmar" about={r.name} confirm={over(r)} fields={{ token, signup: r.signup_id!, accept: "1" }} />
                  <ActionForm inline variant="alt" action={answerRequest} label="Recusar" about={r.name} confirm="Recusar mesmo" fields={{ token, signup: r.signup_id!, accept: "0" }} />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
      {answered.length > 0 && (
        <section className="stack">
          <h2>Pessoas nesta data</h2>
          <div>
            {answered.map((r) => (
              <div key={r.signup_id} className="item">
                {who(r)}
                <div className="row"><StatusTag status={r.status} />{r.whatsapp && <a className="tap" href={whatsappLink(r.whatsapp)} target="_blank" rel="noreferrer">{showWhatsapp(r.whatsapp)}</a>}</div>
                {r.status === "declined" && event.is_open && <ActionForm inline variant="alt small" action={answerRequest} label="Confirmar mesmo assim" about={r.name} confirm={over(r)} fields={{ token, signup: r.signup_id!, accept: "1" }} />}
              </div>
            ))}
          </div>
          <p className="small muted">Precisa tirar alguém da lista? Fale com {CONTACT ? <a href={contactLink()}>a curadoria do Dar a Mão</a> : "a curadoria do Dar a Mão"}.</p>
        </section>
      )}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/form";
import { decideApplication } from "@/lib/actions";
import { dayMonth, showWhatsapp, whatsappLink } from "@/lib/shared";
import { db, requireCurator } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Instituições" };

type Application = {
  id: string; name: string; what: string; city: string; neighborhood: string; contact_name: string;
  contact_whatsapp: string; instagram: string | null; status: "analyzing" | "approved" | "rejected"; created_at: string;
};
const APP_STATUS = { analyzing: "Em análise", approved: "Aprovado", rejected: "Recusado" };

export default async function ApplicationsPage() {
  await requireCurator();
  const applications = await (await db()).from("applications").select("*").order("created_at", { ascending: false }).returns<Application[]>();
  return (
    <section className="stack">
      <h1>Instituições que querem entrar</h1>
      {!applications.data?.length && <p className="muted">Nenhum pedido ainda. Compartilhe a página <Link href="/aplicar">Inscreva seu projeto</Link>.</p>}
      <div>
        {applications.data?.map((a) => (
          <div key={a.id} className="item">
            <div className="row between"><h3>{a.name}</h3><span className="tag">{APP_STATUS[a.status]}</span></div>
            <p className="pre">{a.what}</p>
            <p className="small muted">{a.neighborhood}, {a.city}. Pedido de {dayMonth(a.created_at)}.<br />{a.contact_name}, <a className="tap" href={whatsappLink(a.contact_whatsapp)} target="_blank" rel="noreferrer">{showWhatsapp(a.contact_whatsapp)}</a>{a.instagram && `, Instagram ${a.instagram}`}</p>
            <div className="row">
              {a.status !== "approved" && <ActionForm inline variant="alt" action={decideApplication} label="Aprovar" about={a.name} fields={{ application: a.id, status: "approved" }} />}
              {a.status !== "rejected" && <ActionForm inline variant="quiet" action={decideApplication} label="Recusar" about={a.name} fields={{ application: a.id, status: "rejected" }} />}
              {a.status !== "analyzing" && <ActionForm inline variant="quiet" action={decideApplication} label="Voltar para análise" fields={{ application: a.id, status: "analyzing" }} />}
              {a.status === "approved" && <Link href={`/curadoria/projetos/novo?pedido=${a.id}`}>Criar projeto com estes dados</Link>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

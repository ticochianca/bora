import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, PhotoField } from "@/components/form";
import { addEvent, cancelEvent, saveProject } from "@/lib/actions";
import { CAUSES, CITIES, dateLong, showWhatsapp, type EventRow, type Project } from "@/lib/shared";
import { db, requireCurator } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Editar projeto" };

export default async function EditProject({ params, searchParams }: PageProps<"/curadoria/projetos/[id]">) {
  await requireCurator();
  const { id } = await params;
  const { pedido } = await searchParams;
  const isNew = id === "novo";
  const supabase = await db();

  let project: Partial<Project> = {};
  let contact: { contact_name: string; whatsapp: string } | null = null;
  let events: EventRow[] = [];
  if (!isNew) {
    const [p, c, e] = await Promise.all([
      supabase.from("projects").select("*").eq("id", id).maybeSingle(),
      supabase.from("project_contacts").select("contact_name, whatsapp").eq("project_id", id).maybeSingle(),
      supabase.from("events").select("*").eq("project_id", id).is("cancelled_at", null).gt("starts_at", new Date().toISOString()).order("starts_at"),
    ]);
    if (!p.data) notFound();
    project = p.data;
    contact = c.data;
    events = e.data ?? [];
  } else if (typeof pedido === "string") {
    const { data: a } = await supabase.from("applications").select("*").eq("id", pedido).maybeSingle();
    if (a) {
      project = { name: a.name, description: a.what, city: a.city, neighborhood: a.neighborhood };
      contact = { contact_name: a.contact_name, whatsapp: a.contact_whatsapp };
    }
  }

  return (
    <div className="narrow page stack-lg">
      <div className="stack">
        <p><Link href="/curadoria">Voltar à curadoria</Link></p>
        <h1>{isNew ? "Novo projeto" : project.name}</h1>
        {!isNew && <p><Link href={`/p/${project.slug}`}>Ver página</Link></p>}
      </div>
      <div className="box">
        <ActionForm action={saveProject} label="Salvar projeto" fields={{ id: isNew ? "" : id }}>
          <label>Nome<input name="name" defaultValue={project.name} maxLength={100} required /></label>
          <label>Resumo <small>Uma frase. Aparece na vitrine.</small><input name="summary" defaultValue={project.summary} maxLength={200} required /></label>
          <label>Descrição <small>O que a pessoa vai fazer, o que levar, como é o lugar.</small><textarea name="description" defaultValue={project.description} rows={6} /></label>
          <div className="two">
            <label>Causa<select name="cause" defaultValue={project.cause ?? ""} required><option value="" disabled>Escolha</option>{Object.entries(CAUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Cidade<select name="city" defaultValue={project.city ?? "Recife"}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          </div>
          <label>Bairro<input name="neighborhood" defaultValue={project.neighborhood ?? ""} maxLength={80} /></label>
          <PhotoField folder="projects" label={project.photo_path ? "Trocar foto" : "Foto"} />
          <label className="check"><input type="checkbox" name="accepts_time" defaultChecked={project.accepts_time ?? true} />Recebe voluntários</label>
          <label className="check"><input type="checkbox" name="accepts_money" defaultChecked={project.accepts_money ?? false} />Recebe dinheiro</label>
          <div className="two">
            <label>Chave Pix da instituição<input name="pix_key" defaultValue={project.pix_key ?? ""} /></label>
            <label>Link de doação<input name="donation_url" type="url" defaultValue={project.donation_url ?? ""} placeholder="https://" /></label>
          </div>
          <div className="two">
            <label>Responsável<input name="contact_name" defaultValue={contact?.contact_name} required /></label>
            <label>WhatsApp do responsável<input name="contact_whatsapp" type="tel" defaultValue={contact ? showWhatsapp(contact.whatsapp) : ""} required /></label>
          </div>
          <label>Situação
            <select name="status" defaultValue={project.status ?? "draft"}>
              <option value="draft">Rascunho: só a curadoria vê</option>
              <option value="published">Publicado</option>
              <option value="archived">Arquivado: fora do ar</option>
            </select>
          </label>
        </ActionForm>
      </div>
      {!isNew && (
        <section className="stack">
          <h2>Datas</h2>
          <div>
            {events.map((e) => (
              <div key={e.id} className="item">
                <h3>{dateLong(e.starts_at)}</h3>
                <p className="small">{e.location}. {e.is_limited ? `Vagas limitadas${e.capacity ? ` (${e.capacity})` : ""}, a instituição confirma.` : "Sem limite, aprovação automática."}</p>
                <ActionForm inline variant="quiet" action={cancelEvent} label="Cancelar data" confirm="Cancelar para todos" fields={{ event: e.id }} />
              </div>
            ))}
          </div>
          <div className="box">
            <h3>Nova data</h3>
            <ActionForm action={addEvent} label="Incluir data" fields={{ project: id }}>
              <label>Dia e hora<input name="starts_at" type="datetime-local" required /></label>
              <label>Local<input name="location" maxLength={200} required /></label>
              <label>Observações<input name="notes" maxLength={300} placeholder="O que levar, a que horas chegar" /></label>
              <label className="check"><input type="checkbox" name="is_limited" />Vagas limitadas: a instituição confirma cada pessoa</label>
              <label>Número de vagas <small>Só se for limitado. Pode ficar em branco.</small><input name="capacity" type="number" min={1} inputMode="numeric" /></label>
            </ActionForm>
          </div>
        </section>
      )}
    </div>
  );
}

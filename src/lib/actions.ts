"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { APPROVALS, CAUSES, CITIES, errorText, fromLocalInput, normalizeWhatsapp, slugify, safeNext, MONEY } from "./shared";
import { db, requireCurator, requireProfile } from "./supabase-server";

/** `said` é só para leitor de tela: a mudança já aparece no próprio botão. */
/** `field` é o nome do campo com problema. */
export type State = { error?: string; ok?: string; said?: string; field?: string };

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");

async function call(fn: string, args: Record<string, unknown>, ok: string, said?: string): Promise<State> {
  const supabase = await db();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { error: errorText(error.message) };
  refresh();
  return { ok, said };
}

// Conta -------------------------------------------------------------------

export async function signOut() {
  const supabase = await db();
  await supabase.auth.signOut();
  refresh();
  redirect("/");
}

export async function saveProfile(_: State, f: FormData): Promise<State> {
  const profile = await requireProfile("/conta");
  const whatsapp = normalizeWhatsapp(text(f, "whatsapp"));
  const name = text(f, "name");
  if (name.length < 2) return { error: "Escreva seu nome.", field: "name" };
  if (!whatsapp) return { error: "Confira o WhatsApp: use DDD e número, como (81) 98888-7777.", field: "whatsapp" };
  if (!profile.adult_confirmed_at && f.get("adult") !== "on")
    return { error: "Para usar o Dar a Mão é preciso ter 18 anos ou mais.", field: "adult" };
  const supabase = await db();
  const { error } = await supabase
    .from("profiles")
    .update({
      name,
      whatsapp,
      avatar_path: text(f, "photo_path") || profile.avatar_path,
      adult_confirmed_at: profile.adult_confirmed_at ?? new Date().toISOString(),
    })
    .eq("id", profile.id);
  if (error) return { error: errorText() };
  refresh();
  const next = safeNext(text(f, "next"));
  if (next !== "/") redirect(next);
  return { ok: "Perfil salvo." };
}

// Participação --------------------------------------------------------------

export async function join(_: State, f: FormData): Promise<State> {
  const event = text(f, "event");
  const companions = Number(text(f, "companions") || 0);
  return event
    ? call("join_event", { p_event: event, p_companions: companions }, "Inscrição feita. Veja o próximo passo na página.")
    : call("express_interest", { p_project: text(f, "project"), p_companions: companions }, "Interesse registrado. Veja o contato na página.");
}

export async function cancelSignup(_: State, f: FormData): Promise<State> {
  return call("cancel_signup", { p_signup: text(f, "signup") }, "Inscrição cancelada.");
}

export async function reportAttendance(_: State, f: FormData): Promise<State> {
  const went = text(f, "went") === "yes";
  return call(
    "report_attendance",
    {
      p_signup: text(f, "signup"),
      p_attended: went,
      p_story: text(f, "story") || null,
      p_photo_path: text(f, "photo_path") || null,
      p_recommend: f.get("recommend") === "on",
    },
    went ? "Obrigado por contar como foi!" : "Tudo bem, fica para a próxima.",
  );
}

export async function setDonated(_: State, f: FormData): Promise<State> {
  if (!MONEY) return { error: errorText() };
  const on = text(f, "on") === "1";
  return call("set_donated", { p_project: text(f, "project"), p_on: on }, on ? "Obrigado por doar!" : "Desmarcado.");
}

export async function setRecommendation(_: State, f: FormData): Promise<State> {
  return call("set_recommendation", { p_project: text(f, "project"), p_on: text(f, "on") === "1" }, "",
    text(f, "on") === "1" ? "Você recomenda este projeto." : "Recomendação retirada.");
}

export async function setSaved(_: State, f: FormData): Promise<State> {
  const project_id = text(f, "project");
  const profile = await requireProfile("/minhas");
  const supabase = await db();
  const { error } =
    text(f, "on") === "1"
      ? await supabase.from("saves").insert({ user_id: profile.id, project_id })
      : await supabase.from("saves").delete().eq("user_id", profile.id).eq("project_id", project_id);
  if (error) return { error: errorText() };
  refresh();
  return { said: text(f, "on") === "1" ? "Projeto salvo." : "Projeto retirado dos salvos." };
}

// Instituições ----------------------------------------------------------------

export async function apply(_: State, f: FormData): Promise<State> {
  if (text(f, "site")) return { ok: "Pedido enviado." }; // campo invisível: só robô preenche
  const whatsapp = normalizeWhatsapp(text(f, "whatsapp"));
  if (!whatsapp) return { error: "Confira o WhatsApp: use DDD e número, como (81) 98888-7777.", field: "whatsapp" };
  if (text(f, "what").length < 10) return { error: "Conte um pouco mais sobre o que o projeto faz.", field: "what" };
  if (!CITIES.includes(text(f, "city"))) return { error: "Escolha a cidade.", field: "city" };
  return call(
    "submit_application",
    {
      p_name: text(f, "name"),
      p_what: text(f, "what"),
      p_city: text(f, "city"),
      p_neighborhood: text(f, "neighborhood"),
      p_contact_name: text(f, "contact_name"),
      p_contact_whatsapp: whatsapp,
      p_instagram: text(f, "instagram") || null,
    },
    "Pedido enviado. A curadoria vai falar com você pelo WhatsApp.",
  );
}

export async function answerRequest(_: State, f: FormData): Promise<State> {
  const accept = text(f, "accept") === "1";
  return call(
    "answer_request",
    { p_token: text(f, "token"), p_signup: text(f, "signup"), p_accept: accept },
    accept ? "Confirmado." : "Recusado.",
  );
}

// Curadoria (o banco confere a permissão de novo em cada escrita) ---------------

export async function curatorAnswer(_: State, f: FormData): Promise<State> {
  await requireCurator();
  return call("curator_answer", { p_signup: text(f, "signup"), p_accept: text(f, "accept") === "1" }, "Pronto.");
}

export async function saveProject(_: State, f: FormData): Promise<State> {
  await requireCurator();
  const id = text(f, "id");
  const name = text(f, "name");
  const cause = text(f, "cause");
  const contactWhatsapp = normalizeWhatsapp(text(f, "contact_whatsapp"));
  const accepts_money = f.get("accepts_money") === "on";
  const accepts_time = f.get("accepts_time") === "on";
  const pix_key = text(f, "pix_key") || null;
  const donation_url = text(f, "donation_url") || null;

  if (name.length < 2 || !slugify(name)) return { error: "Escreva o nome do projeto.", field: "name" };
  if (!(cause in CAUSES) || !CITIES.includes(text(f, "city"))) return { error: "Escolha a causa e a cidade.", field: "cause" };
  const approval = text(f, "approval");
  if (!(approval in APPROVALS)) return { error: "Escolha como as vagas são aprovadas." };
  if (MONEY) {
    if (!accepts_time && !accepts_money) return { error: "Marque se o projeto recebe tempo, dinheiro ou os dois." };
    if (accepts_money && !pix_key && !donation_url) return { error: "Para receber dinheiro, informe a chave Pix ou o link de doação." };
    if (donation_url && !donation_url.startsWith("https://")) return { error: "O link de doação precisa começar com https://" };
  }
  if (!text(f, "contact_name") || !contactWhatsapp) return { error: "Informe o nome e o WhatsApp do responsável, com DDD.", field: text(f, "contact_name") ? "contact_whatsapp" : "contact_name" };

  const supabase = await db();
  const row = {
    name,
    summary: text(f, "summary").slice(0, 200),
    description: text(f, "description"),
    cause,
    city: text(f, "city"),
    neighborhood: text(f, "neighborhood") || null,
    // Sem dinheiro no site, o cadastro não mostra estes campos: salvar não pode apagar o que já existe.
    ...(MONEY ? { accepts_time, accepts_money, pix_key, donation_url } : {}),
    approval,
    status: text(f, "status"),
    ...(text(f, "photo_path") ? { photo_path: text(f, "photo_path") } : {}),
  };
  let projectId = id;
  if (id) {
    const { error } = await supabase.from("projects").update(row).eq("id", id);
    if (error) return { error: errorText() };
  } else {
    let slug = slugify(name);
    const { data: taken } = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
    if (taken) slug = `${slug}-${crypto.randomUUID().slice(0, 4)}`;
    const { data, error } = await supabase.from("projects").insert({ ...row, slug }).select("id").single();
    if (error) return { error: errorText() };
    projectId = data.id;
  }
  const { error } = await supabase
    .from("project_contacts")
    .upsert({ project_id: projectId, contact_name: text(f, "contact_name"), whatsapp: contactWhatsapp });
  if (error) return { error: "O projeto foi salvo, mas o contato não. Tente salvar de novo." };
  refresh();
  if (!id) redirect(`/curadoria/projetos/${projectId}`);
  return { ok: "Projeto salvo." };
}

export async function setProjectStatus(_: State, f: FormData): Promise<State> {
  await requireCurator();
  const supabase = await db();
  const { error } = await supabase.from("projects").update({ status: text(f, "status") }).eq("id", text(f, "project"));
  if (error) return { error: errorText() };
  refresh();
  return { ok: text(f, "status") === "published" ? "Projeto publicado." : "Projeto inativado." };
}

export async function setCurator(_: State, f: FormData): Promise<State> {
  await requireCurator();
  return call("set_curator", { p_user: text(f, "user"), p_on: text(f, "on") === "1" }, "",
    text(f, "on") === "1" ? "Pessoa incluída na curadoria." : "Pessoa retirada da curadoria.");
}

/** Início e término, que é opcional e no mesmo dia. */
function eventTime(f: FormData): { error: string; field: string } | { starts_at: string; ends_at: string | null } {
  const when = text(f, "starts_at");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when)) return { error: "Informe a data e a hora.", field: "starts_at" };
  const starts_at = fromLocalInput(when);
  if (new Date(starts_at) <= new Date()) return { error: "A data precisa ser no futuro.", field: "starts_at" };
  const end = text(f, "ends_at");
  if (!end) return { starts_at, ends_at: null };
  if (!/^\d{2}:\d{2}$/.test(end) || end <= when.slice(11)) return { error: "O término precisa ser depois do começo, no mesmo dia.", field: "ends_at" };
  return { starts_at, ends_at: fromLocalInput(`${when.slice(0, 10)}T${end}`) };
}

export async function updateEvent(_: State, f: FormData): Promise<State> {
  await requireCurator();
  const time = eventTime(f);
  if ("error" in time) return time;
  const supabase = await db();
  const { error } = await supabase.from("events")
    .update({ ...time, location: text(f, "location"), notes: text(f, "notes") })
    .eq("id", text(f, "event"));
  if (error) return { error: errorText() };
  refresh();
  return { ok: "Data atualizada. Se mudou dia, hora ou local, avise quem já se inscreveu." };
}

export async function markNotified(_: State, f: FormData): Promise<State> {
  await requireCurator();
  return call("mark_notified", { p_signups: text(f, "signups").split(",") }, "Marcado como avisado.");
}

export async function addEvent(_: State, f: FormData): Promise<State> {
  await requireCurator();
  const time = eventTime(f);
  if ("error" in time) return time;
  const approval = text(f, "approval");
  if (!(approval in APPROVALS)) return { error: "Escolha como as vagas são aprovadas." };
  const capacity = Number(text(f, "capacity"));
  const supabase = await db();
  const { error } = await supabase.from("events").insert({
    project_id: text(f, "project"),
    ...time,
    location: text(f, "location"),
    notes: text(f, "notes"),
    approval,
    capacity: approval !== "auto" && capacity > 0 ? capacity : null,
  });
  if (error) return { error: errorText() };
  refresh();
  return { ok: "Data incluída." };
}

export async function cancelEvent(_: State, f: FormData): Promise<State> {
  await requireCurator();
  const supabase = await db();
  const { error } = await supabase
    .from("events")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("id", text(f, "event"));
  if (error) return { error: errorText() };
  refresh();
  return { ok: "Data cancelada. Avise as pessoas inscritas." };
}

export async function decideApplication(_: State, f: FormData): Promise<State> {
  await requireCurator();
  const supabase = await db();
  const { error } = await supabase
    .from("applications")
    .update({ status: text(f, "status") })
    .eq("id", text(f, "application"));
  if (error) return { error: errorText() };
  refresh();
  return { ok: "Atualizado." };
}

export async function toggleStory(_: State, f: FormData): Promise<State> {
  await requireCurator();
  const supabase = await db();
  const { error } = await supabase
    .from("stories")
    .update({ removed_at: text(f, "remove") === "1" ? new Date().toISOString() : null })
    .eq("id", text(f, "story"));
  if (error) return { error: errorText() };
  refresh();
  return { ok: "Atualizado." };
}

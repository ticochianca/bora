export const CAUSES = {
  alimentacao: "Alimentação",
  criancas: "Crianças",
  idosos: "Idosos",
  animais: "Animais",
  "meio-ambiente": "Meio ambiente",
  outras: "Outras causas",
} as const;
export type Cause = keyof typeof CAUSES;

export const CITIES = [
  "Recife", "Olinda", "Jaboatão dos Guararapes", "Paulista", "Camaragibe", "Cabo de Santo Agostinho",
  "Abreu e Lima", "Araçoiaba", "Goiana", "Igarassu", "Ilha de Itamaracá", "Ipojuca", "Itapissuma",
  "Moreno", "São Lourenço da Mata",
];

/**
 * Começamos só com doação de tempo. `true` traz de volta tudo o que é de dinheiro:
 * menu, filtro, Pix, "Já doei" e os campos do cadastro. Os dados continuam no banco.
 */
export const MONEY: boolean = false;

/** WhatsApp (só números, com 55) ou e-mail da curadoria. Vazio, o site não mostra contato. */
export const CONTACT: string = "";
export const contactLink = () => (CONTACT.includes("@") ? `mailto:${CONTACT}` : `https://wa.me/${CONTACT}`);

export type Approval = "auto" | "institution" | "curator";
export const APPROVALS: Record<Approval, string> = {
  auto: "Automática: sem limite de vagas",
  institution: "A instituição confirma cada pessoa",
  curator: "A curadoria confirma cada pessoa",
};

export type ProjectStatus = "draft" | "published" | "archived";
export const PROJECT_STATUS: Record<ProjectStatus, string> = { draft: "Rascunho", published: "Publicado", archived: "Inativo" };

export type ProjectStats = {
  project_id: string;
  recommendations: number;
  /** Dos que recomendam, quantos já participaram ou doaram. */
  experienced: number;
  donors: number;
  participants: number;
  next_date: string | null;
};

export type Project = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  cause: Cause;
  city: string;
  neighborhood: string | null;
  accepts_time: boolean;
  accepts_money: boolean;
  pix_key: string | null;
  donation_url: string | null;
  photo_path: string | null;
  approval: Approval;
  status: ProjectStatus;
  is_example: boolean;
};

export type EventRow = {
  id: string;
  project_id: string;
  starts_at: string;
  ends_at: string | null;
  location: string;
  notes: string;
  approval: Approval;
  capacity: number | null;
  cancelled_at: string | null;
};

export type SignupStatus = "interest" | "pending" | "confirmed" | "declined" | "cancelled";

const TZ = "America/Recife";
export const dateLong = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
  }).format(new Date(iso));
const hour = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
/** "domingo, 10 de janeiro às 14:00, até 16:00" */
export const dateRange = (e: { starts_at: string; ends_at?: string | null }) =>
  dateLong(e.starts_at) + (e.ends_at ? `, até ${hour(e.ends_at)}` : "");
/** Valor para <input type="datetime-local">, no horário do Recife. */
export const toLocalInput = (iso: string) => new Date(Date.parse(iso) - 3 * 36e5).toISOString().slice(0, 16);
export const toLocalTime = (iso: string) => toLocalInput(iso).slice(11);
export const mapLink = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
export const dateShort = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" })
    .format(new Date(iso)).replaceAll(".", "");
/** Partes da data para a folhinha do cartão: "dom", "10", "jan". */
export const dateParts = (iso: string) => {
  const part = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, ...o }).format(new Date(iso)).replace(".", "");
  return { weekday: part({ weekday: "short" }), day: part({ day: "numeric" }), month: part({ month: "short" }) };
};
export const dayMonth = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric", month: "long" }).format(new Date(iso));

/** "2027-01-09T16:00" digitado no formulário é horário do Recife, que não tem horário de verão. */
export const fromLocalInput = (value: string) => new Date(`${value}:00-03:00`).toISOString();

/** Aceita "(81) 98888-7777" e guarda "5581988887777". */
export function normalizeWhatsapp(value: string): string | null {
  const digits = value.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) return digits;
  return null;
}
export const showWhatsapp = (v: string) => v.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");
export const whatsappLink = (number: string, text?: string) =>
  `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const photoUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/photos/${path.split("/").map(encodeURIComponent).join("/")}`;

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** Só caminhos internos, para o login não virar redirecionador aberto. */
export const safeNext = (value: string | null | undefined) =>
  value && /^\/(?![/\\])[^\s\\]*$/.test(value) ? value : "/";

const ERRORS: Record<string, string> = {
  perfil_incompleto: "Complete seu perfil antes de continuar.",
  data_indisponivel: "Essa data não está mais disponível.",
  projeto_indisponivel: "Esse projeto não está disponível no momento.",
  ja_inscrito: "Você já está inscrito.",
  nao_pode_cancelar: "Essa inscrição não pode mais ser cancelada.",
  nao_pode_responder: "Essa participação já foi respondida ou ainda não aconteceu.",
  relato_curto: "Conte um pouco mais, ou deixe o texto em branco e envie só a foto.",
  foto_invalida: "Não foi possível usar essa foto. Escolha outra.",
  muitas_candidaturas: "Recebemos muitos pedidos agora. Tente de novo em uma hora.",
  pedido_indisponivel: "Esse pedido já foi respondido ou a data passou.",
  proprio_acesso: "Você não pode tirar o seu próprio acesso. Peça a outra pessoa da curadoria.",
  pessoa_nao_encontrada: "Essa pessoa não foi encontrada.",
  sem_permissao: "Você não tem acesso a essa ação.",
};
export const errorText = (message?: string) =>
  ERRORS[message ?? ""] ?? "Não foi você: algo falhou no site. Tente de novo em instantes.";

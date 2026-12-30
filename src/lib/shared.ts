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
  status: "draft" | "published" | "archived";
  is_example: boolean;
};

export type EventRow = {
  id: string;
  project_id: string;
  starts_at: string;
  location: string;
  notes: string;
  is_limited: boolean;
  capacity: number | null;
  cancelled_at: string | null;
};

export type SignupStatus = "interest" | "pending" | "confirmed" | "declined" | "cancelled";

const TZ = "America/Recife";
export const dateLong = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
  }).format(new Date(iso));
export const dateShort = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" })
    .format(new Date(iso)).replaceAll(".", "");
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
  foto_invalida: "Não foi possível usar essa foto. Escolha outra.",
  so_quem_participou: "Só quem participou ou doou pode recomendar.",
  muitas_candidaturas: "Recebemos muitos pedidos agora. Tente de novo em uma hora.",
  pedido_indisponivel: "Esse pedido já foi respondido ou a data passou.",
  sem_permissao: "Você não tem acesso a essa ação.",
};
export const errorText = (message?: string) =>
  ERRORS[message ?? ""] ?? "Não deu certo. Confira os dados e tente de novo.";

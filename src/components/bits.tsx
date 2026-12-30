import { CauseCover } from "./clasp";
import { plural, photoUrl, type Project, type ProjectStats, type SignupStatus } from "@/lib/shared";

export function Cover({ project, big }: { project: Pick<Project, "cause" | "photo_path" | "is_example">; big?: boolean }) {
  return (
    <div className={big ? "cover big" : "cover"}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {project.photo_path ? <img src={photoUrl(project.photo_path)} alt="" /> : <CauseCover cause={project.cause} />}
      {project.is_example && <span className="tag example">Exemplo</span>}
    </div>
  );
}

export function Avatar({ name, path, url }: { name: string; path?: string | null; url?: string | null }) {
  const src = path ? photoUrl(path) : url;
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img className="avatar" src={src} alt="" referrerPolicy="no-referrer" />;
  return <span className="avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>;
}

/** "★ 12 · 8 já participaram": o total e quanto dele vem de quem já ajudou. */
export function Stars({ stats }: { stats?: ProjectStats }) {
  const total = Number(stats?.recommendations ?? 0);
  const experienced = Number(stats?.experienced ?? 0);
  // "★ 0" passaria a ideia de que ninguém confia no projeto.
  if (!total) return null;
  return (
    <span className="stars">
      <span className="star" aria-hidden="true">★</span>
      <span className="sr">{plural(total, "recomendação", "recomendações")}</span>
      <strong aria-hidden="true">{total}</strong>
      {experienced > 0 && <span className="muted">· {plural(experienced, "já participou", "já participaram")}</span>}
    </span>
  );
}

const LABELS: Record<SignupStatus, string> = {
  interest: "Interesse marcado",
  pending: "Aguardando confirmação",
  confirmed: "Confirmado",
  declined: "Sem vaga desta vez",
  cancelled: "Cancelado",
};
export const StatusTag = ({ status }: { status: SignupStatus }) => <span className={`tag ${status}`}>{LABELS[status]}</span>;

import { CauseCover } from "./umbrella";
import { photoUrl, type Project, type SignupStatus } from "@/lib/bora";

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

const LABELS: Record<SignupStatus, string> = {
  interest: "Interesse marcado",
  pending: "Aguardando confirmação",
  confirmed: "Confirmado",
  declined: "Sem vaga desta vez",
  cancelled: "Cancelado",
};
export const StatusTag = ({ status }: { status: SignupStatus }) => <span className={`tag ${status}`}>{LABELS[status]}</span>;

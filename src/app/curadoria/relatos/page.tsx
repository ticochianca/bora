import type { Metadata } from "next";
import { ActionForm } from "@/components/form";
import { toggleStory } from "@/lib/actions";
import { dayMonth, photoUrl } from "@/lib/shared";
import { db, requireCurator } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Relatos" };

type Story = {
  id: string; body: string; photo_path: string | null; created_at: string; removed_at: string | null;
  projects: { name: string }; profiles: { name: string };
};

export default async function StoriesPage() {
  await requireCurator();
  const stories = await (await db()).from("stories")
    .select("id, body, photo_path, created_at, removed_at, projects (name), profiles (name)")
    .order("created_at", { ascending: false }).limit(100).returns<Story[]>();
  return (
    <section className="stack">
      <h1>Relatos</h1>
      {!stories.data?.length && <p className="muted">Nenhum relato ainda.</p>}
      <div>
        {stories.data?.map((s) => (
          <div key={s.id} className="item">
            {s.removed_at && <p><span className="tag">Fora da página</span></p>}
            <p className="small muted">{s.profiles.name}, {s.projects.name}, {dayMonth(s.created_at)}</p>
            {s.body && <p className="pre">{s.body}</p>}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.photo_path && <img src={photoUrl(s.photo_path)} alt="Foto do relato" loading="lazy" style={{ maxHeight: 220 }} />}
            <ActionForm inline variant="quiet" action={toggleStory} label={s.removed_at ? "Publicar de novo" : "Remover da página"} about={`${s.profiles.name}, ${s.projects.name}`} fields={{ story: s.id, remove: s.removed_at ? "0" : "1" }} />
          </div>
        ))}
      </div>
    </section>
  );
}

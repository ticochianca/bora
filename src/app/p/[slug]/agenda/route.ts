import type { EventRow } from "@/lib/shared";
import { db } from "@/lib/supabase-server";

const stamp = (iso: string | number) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");
const clean = (s: string) => s.replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n");

/** Arquivo de agenda, que o celular abre direto no calendário. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const id = new URL(request.url).searchParams.get("data") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Data não encontrada", { status: 404 });
  const { data } = await (await db()).from("events").select("*, projects!inner (name, slug, city)")
    .eq("id", id).eq("projects.slug", slug).is("cancelled_at", null).maybeSingle();
  const event = data as (EventRow & { projects: { name: string; city: string } }) | null;
  if (!event) return new Response("Data não encontrada", { status: 404 });
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dar a Mao//PT-BR", "BEGIN:VEVENT",
    `UID:${event.id}@daramao`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(event.starts_at)}`,
    // Sem hora de término cadastrada, reserva duas horas na agenda.
    `DTEND:${stamp(event.ends_at ?? Date.parse(event.starts_at) + 2 * 36e5)}`,
    `SUMMARY:${clean(event.projects.name)}`, `LOCATION:${clean(`${event.location}, ${event.projects.city}`)}`,
    `DESCRIPTION:${clean([event.notes, new URL(`/p/${slug}`, request.url).href].filter(Boolean).join("\n"))}`,
    "END:VEVENT", "END:VCALENDAR", "",
  ];
  return new Response(lines.join("\r\n"), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="${slug}.ics"` },
  });
}

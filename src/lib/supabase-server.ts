import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";

export async function db() {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll(list) {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // Server Components não gravam cookies; o proxy.ts renova a sessão.
          }
        },
      },
    },
  );
}

/** O botão do Google aparece sozinho quando o provedor é ligado no painel do Supabase. */
export async function hasGoogleLogin() {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3000),
    });
    return res.ok && (await res.json()).external?.google === true;
  } catch {
    return false;
  }
}

export type Profile = {
  id: string;
  name: string | null;
  whatsapp: string | null;
  avatar_path: string | null;
  avatar_url: string | null;
  adult_confirmed_at: string | null;
  is_curator: boolean;
};

export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await db();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, name, whatsapp, avatar_path, avatar_url, adult_confirmed_at, is_curator")
    .eq("id", data.user.id)
    .single();
  return profile;
});

export async function requireProfile(next: string): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return profile;
}

export async function requireCurator(): Promise<Profile> {
  const profile = await requireProfile("/curadoria");
  if (!profile.is_curator) redirect("/");
  return profile;
}

export const isReady = (p: Profile) => Boolean(p.name && p.whatsapp && p.adult_confirmed_at);

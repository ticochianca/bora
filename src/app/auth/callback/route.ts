import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/shared";
import { db, getProfile, isReady } from "@/lib/supabase-server";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get("next"));
  const supabase = await db();
  const code = params.get("code");
  const token_hash = params.get("token_hash");
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : token_hash
      ? await supabase.auth.verifyOtp({ token_hash, type: (params.get("type") ?? "email") as EmailOtpType })
      : { error: true };
  const go = (path: string) => NextResponse.redirect(new URL(path, request.nextUrl.origin));
  if (error) return go(`/entrar?erro=link&next=${encodeURIComponent(next)}`);
  const profile = await getProfile();
  if (profile && !isReady(profile)) return go(`/conta?next=${encodeURIComponent(next)}`);
  return go(next);
}

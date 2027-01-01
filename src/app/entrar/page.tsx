import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/shared";
import { getProfile, hasGoogleLogin } from "@/lib/supabase-server";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/entrar">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  if (await getProfile()) redirect(next);
  const google = await hasGoogleLogin();
  return (
    <div className="narrow page stack">
      <h1>Entrar</h1>
      <p>{google ? "Sem senha: use sua conta do Google ou receba um link por e-mail. Se ainda não tem conta, ela é criada na hora." : "Sem senha: você recebe um link por e-mail. Se ainda não tem conta, ela é criada na hora."}</p>
      {params.erro && <p className="msg error" role="alert">Esse link venceu ou já foi usado. Peça outro abaixo e abra neste mesmo navegador.</p>}
      <LoginForm next={next} google={google} />
    </div>
  );
}

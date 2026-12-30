"use client";

import { useState } from "react";
import { browserDb } from "@/lib/supabase-browser";

/** O mesmo código 429 cobre dois limites: o intervalo por pessoa (diz os segundos) e o total de e-mails por hora do site. */
function sendError(error: { status?: number; message: string }, google: boolean) {
  if (error.status !== 429) return "Não foi possível enviar o link. Confira o e-mail e tente de novo.";
  const seconds = error.message.match(/after (\d+) second/)?.[1];
  if (seconds) return `Acabamos de enviar um link. Se não chegar, peça outro em ${seconds} segundos.`;
  return `O site atingiu o limite de e-mails por hora. ${google ? "Entre com Google ou tente" : "Tente"} de novo mais tarde.`;
}

export function LoginForm({ next, google }: { next: string; google: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const back = () => `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function sendLink(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    setBusy(true);
    setError("");
    const { error } = await browserDb().auth.signInWithOtp({ email, options: { emailRedirectTo: back() } });
    setBusy(false);
    if (error) setError(sendError(error, google));
    else setSentTo(email);
  }

  async function withGoogle() {
    setBusy(true);
    const { error } = await browserDb().auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } });
    if (error) { setBusy(false); setError("Não foi possível abrir o Google. Tente pelo e-mail."); }
  }

  if (sentTo) return <p className="msg ok" role="status">Link enviado para {sentTo}. Abra o e-mail neste mesmo aparelho para entrar.</p>;
  return (
    <div className="box">
      {google && <button className="btn wide" onClick={withGoogle} disabled={busy}>Entrar com Google</button>}
      <form onSubmit={sendLink}>
        <label>E-mail<input type="email" name="email" autoComplete="email" required /></label>
        {error && <p className="msg error" role="alert">{error}</p>}
        <button className={google ? "btn alt" : "btn"} disabled={busy}>{busy ? "Enviando…" : "Receber link"}</button>
      </form>
    </div>
  );
}

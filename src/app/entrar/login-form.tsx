"use client";

import { useState } from "react";
import { browserDb } from "@/lib/supabase-browser";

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
    if (error) setError(error.status === 429 ? "Muitos pedidos seguidos. Espere um minuto e tente de novo." : "Não foi possível enviar o link. Confira o e-mail e tente de novo.");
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
      {google && <button className="btn alt wide" onClick={withGoogle} disabled={busy}>Entrar com Google</button>}
      <form onSubmit={sendLink}>
        <label>E-mail<input type="email" name="email" autoComplete="email" required /></label>
        {error && <p className="msg error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? "Enviando…" : "Receber link"}</button>
      </form>
    </div>
  );
}

"use client";

import { startTransition, useActionState, useState } from "react";
import type { State } from "@/lib/actions";
import { browserDb } from "@/lib/supabase-browser";

type Action = (state: State, form: FormData) => Promise<State>;

/** Formulário ligado a uma server action, com aviso de erro/sucesso e botão travado durante o envio. */
export function ActionForm({
  action, label, fields, children, variant = "", inline = false, confirm,
}: {
  action: Action;
  label: string;
  fields?: Record<string, string>;
  children?: React.ReactNode;
  variant?: string;
  inline?: boolean;
  /** Pede um segundo toque antes de enviar. */
  confirm?: string;
}) {
  const [state, run, busy] = useActionState(action, {});
  const [armed, setArmed] = useState(false);
  const waiting = confirm && !armed;
  return (
    <form
      className={inline ? "inline" : undefined}
      // onSubmit em vez de action: o React limparia os campos também quando dá erro.
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        startTransition(() => run(form));
        setArmed(false);
      }}
    >
      {Object.entries(fields ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      {state.error && <p className="msg error" role="alert">{state.error}</p>}
      {state.ok && <p className="msg ok" role="status">{state.ok}</p>}
      {waiting ? (
        <button key="arm" type="button" className={`btn ${variant}`} onClick={() => setArmed(true)}>{label}</button>
      ) : (
        <button key="go" className={`btn ${variant}`} disabled={busy}>{busy ? "Enviando…" : (armed && confirm) || label}</button>
      )}
    </form>
  );
}

/** Envia a foto direto para o armazenamento e guarda só o caminho no formulário. */
export function PhotoField({ folder, label }: { folder: string; label: string }) {
  const [path, setPath] = useState("");
  const [status, setStatus] = useState("");
  async function upload(file: File | undefined) {
    setPath("");
    if (!file) return setStatus("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setStatus("Use uma foto JPG, PNG ou WebP.");
    if (file.size > 5 * 1024 * 1024) return setStatus("A foto precisa ter até 5 MB.");
    setStatus("Enviando foto…");
    const target = `${folder}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
    const { error } = await browserDb().storage.from("photos").upload(target, file, { cacheControl: "31536000" });
    if (error) return setStatus("Não foi possível enviar a foto. Tente de novo.");
    setPath(target);
    setStatus("Foto pronta. Falta salvar.");
  }
  return (
    <label>
      {label}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0])} />
      <input type="hidden" name="photo_path" value={path} />
      {status && <small role="status">{status}</small>}
    </label>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn alt"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 2500);
      }}
    >
      {done ? "Copiado" : label}
    </button>
  );
}

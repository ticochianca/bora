"use client";

import { unstable_rethrow } from "next/navigation";
import { createContext, startTransition, use, useActionState, useEffect, useId, useMemo, useRef, useState } from "react";
import { announce } from "@/components/notice";
import type { State } from "@/lib/actions";
import { browserDb } from "@/lib/supabase-browser";

type Action = (state: State, form: FormData) => Promise<State>;

/** Deixa o botão esperar enquanto uma foto sobe, e avisa o campo quando ela foi salva. */
const Upload = createContext<{ setUploading: (busy: boolean) => void; saved: State | null }>({ setUploading: () => {}, saved: null });

const OFFLINE = "Sem conexão com o site. O que você preencheu continua aqui: tente de novo.";

/**
 * Depois de uma ação, a página atualiza e o formulário costuma sair da tela.
 * Leva o foco para o bloco onde ele estava, para quem usa teclado ou leitor de tela não voltar ao topo.
 */
function keepPlace(around: HTMLElement[]) {
  if (document.activeElement && document.activeElement !== document.body) return;
  const place = around.find((el) => el.isConnected);
  if (!place) return;
  place.tabIndex = -1;
  place.focus({ preventScroll: true });
}

/** Formulário ligado a uma server action, com aviso de erro/sucesso e botão travado durante o envio. */
export function ActionForm({
  action, label, fields, children, variant = "", inline = false, confirm, about, pressed, after,
}: {
  action: Action;
  label: string;
  fields?: Record<string, string>;
  children?: React.ReactNode;
  variant?: string;
  inline?: boolean;
  /** Pede um segundo toque antes de enviar. */
  confirm?: string;
  /** Diz a quem ou a que data o botão se refere, quando há vários iguais na tela. */
  about?: string;
  /** Para botões que ligam e desligam. */
  pressed?: boolean;
  /** O que fazer com o formulário depois de dar certo. */
  after?: "clear" | "hide";
}) {
  const left = useRef<{ at: number; path: string; text?: string; around: HTMLElement[] } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);
  const around = useRef<HTMLElement[]>([]);
  const [state, run, busy] = useActionState(async (prev: State, form: FormData): Promise<State> => {
    try {
      const result = await action(prev, form);
      if (result.said) announce(result.said, false);
      if (!result.error) left.current = { at: Date.now(), path: location.pathname, text: result.ok, around: around.current };
      return result;
    } catch (error) {
      unstable_rethrow(error); // redirecionamentos também chegam por aqui
      return { error: OFFLINE };
    }
  }, {});
  const [armedAt, setArmedAt] = useState(0);
  const [uploading, setUploading] = useState(false);
  const upload = useMemo(() => ({ setUploading, saved: state.ok ? state : null }), [state]);

  // O aviso de sucesso sumiria junto com o formulário: passa para o aviso geral da página.
  useEffect(() => () => {
    const last = left.current;
    if (!last || Date.now() - last.at > 3000 || last.path !== location.pathname) return;
    left.current = null;
    if (last.text) announce(last.text, true);
    keepPlace(last.around);
  }, []);

  // Marca o campo com problema e leva a pessoa até ele.
  const errorId = useId();
  useEffect(() => {
    const form = formRef.current;
    form?.querySelectorAll("[aria-invalid]").forEach((el) => { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); });
    const field = state.field && form?.elements.namedItem(state.field);
    if (field instanceof HTMLElement) {
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", errorId);
      field.focus();
    }
    if (state.ok && after === "clear") form?.reset();
    if (state.ok && after === "hide") doneRef.current?.focus();
  }, [state, after, errorId]);

  if (state.ok && after === "hide") return <p ref={doneRef} tabIndex={-1} className="msg ok">{state.ok}</p>;
  const shown = busy ? "Enviando…" : uploading ? "Esperando a foto…" : (armedAt && confirm) || label;
  return (
    <form
      ref={formRef}
      className={inline ? "inline" : undefined}
      // onSubmit em vez de action: o React limparia os campos também quando dá erro.
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || uploading) return;
        if (confirm) {
          if (!armedAt) return setArmedAt(e.timeStamp);
          // Um toque duplo sem querer não vale como confirmação.
          if (e.timeStamp - armedAt < 700) return;
        }
        around.current = [];
        for (let el = e.currentTarget.parentElement; el; el = el.parentElement)
          if (el.matches(".item, .box, section, main")) around.current.push(el);
        const form = new FormData(e.currentTarget);
        startTransition(() => run(form));
        setArmedAt(0);
      }}
    >
      {Object.entries(fields ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <Upload value={upload}>{children}</Upload>
      {state.error && <p className="msg error" role="alert" id={errorId}>{state.error}</p>}
      {state.ok && <p className="msg ok" role="status">{state.ok}</p>}
      {/* aria-disabled em vez de disabled: um botão desligado perderia o foco. */}
      <button className={`btn ${variant}`} aria-disabled={busy || uploading || undefined}
        aria-label={about && `${shown}: ${about}`} aria-pressed={pressed}>
        {shown}
      </button>
    </form>
  );
}

/** Envia a foto direto para o armazenamento e guarda só o caminho no formulário. */
export function PhotoField({ folder, label }: { folder: string; label: string }) {
  const [path, setPath] = useState("");
  const [status, setStatus] = useState("");
  const { setUploading, saved } = use(Upload);
  const [cleared, setCleared] = useState(saved);
  if (saved !== cleared) { setCleared(saved); setPath(""); setStatus(""); }
  async function upload(file: File | undefined) {
    setPath("");
    if (!file) return setStatus("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setStatus("Use uma foto JPG, PNG ou WebP.");
    if (file.size > 5 * 1024 * 1024) return setStatus("A foto precisa ter até 5 MB.");
    setStatus("Enviando foto…");
    const target = `${folder}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
    setUploading(true);
    const { error } = await browserDb().storage.from("photos").upload(target, file, { cacheControl: "31536000" });
    setUploading(false);
    if (error) return setStatus("Não foi possível enviar a foto. Tente de novo.");
    setPath(target);
    setStatus("Foto pronta. Ela entra quando você tocar no botão abaixo.");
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

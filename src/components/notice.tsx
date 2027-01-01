"use client";

import { useEffect, useState } from "react";

type Detail = { text: string; visible: boolean };

/** Mostra (ou só lê, para leitor de tela) o resultado de uma ação cujo formulário já saiu da tela. */
export const announce = (text: string, visible: boolean) =>
  window.dispatchEvent(new CustomEvent<Detail>("aviso", { detail: { text, visible } }));

export function Notice() {
  const [notice, setNotice] = useState<Detail>({ text: "", visible: false });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = (e: Event) => {
      setNotice((e as CustomEvent<Detail>).detail);
      clearTimeout(timer);
      timer = setTimeout(() => setNotice({ text: "", visible: false }), 7000);
    };
    window.addEventListener("aviso", show);
    return () => { window.removeEventListener("aviso", show); clearTimeout(timer); };
  }, []);
  // A área fica sempre na página: leitores de tela só anunciam mudanças em algo que já existia.
  return <div role="status" className={notice.visible && notice.text ? "notice" : "sr"}>{notice.text}</div>;
}

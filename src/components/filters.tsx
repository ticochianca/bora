"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CAUSES, MONEY, plural, type Cause } from "@/lib/shared";

type Values = { ajuda: string; causa: string; cidade: string };

const HELP = [["", "Tudo"], ["tempo", "Doar tempo"], ["dinheiro", "Doar dinheiro"]];

/** Cada escolha vale na hora, sem botão de filtrar e sem voltar ao topo da página. */
export function Filters({ causes, cities, count, ...values }: Values & { causes: Cause[]; cities: string[]; count: number }) {
  const router = useRouter();
  const href = (change: Partial<Values>) => {
    const filled = Object.entries({ ...values, ...change }).filter(([, v]) => v);
    return filled.length ? `/?${new URLSearchParams(filled)}` : "/";
  };
  const go = (change: Partial<Values>) => router.push(href(change), { scroll: false });
  return (
    <div className="filters" role="group" aria-label="Filtrar projetos">
      {MONEY && (
        <div className="segments">
          {HELP.map(([value, label]) => (
            <Link key={label} href={href({ ajuda: value })} scroll={false} aria-current={values.ajuda === value ? "true" : undefined}>{label}</Link>
          ))}
        </div>
      )}
      <select value={values.causa} onChange={(e) => go({ causa: e.target.value })} aria-label="Causa">
        <option value="">Causa: todas</option>
        {(Object.keys(CAUSES) as Cause[]).filter((k) => causes.includes(k) || k === values.causa).map((k) => <option key={k} value={k}>{CAUSES[k]}</option>)}
      </select>
      <select value={values.cidade} onChange={(e) => go({ cidade: e.target.value })} aria-label="Cidade">
        <option value="">Cidade: todas</option>
        {[...new Set(values.cidade ? [...cities, values.cidade] : cities)].sort((a, b) => a.localeCompare(b)).map((c) => <option key={c}>{c}</option>)}
      </select>
      <p className="sr" role="status">{plural(count, "projeto", "projetos")} na lista</p>
    </div>
  );
}

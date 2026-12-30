"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["/curadoria", "Pendências"],
  ["/curadoria/projetos", "Projetos"],
  ["/curadoria/instituicoes", "Instituições"],
  ["/curadoria/relatos", "Relatos"],
  ["/curadoria/pessoas", "Pessoas"],
];

export function CuratorTabs() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Curadoria">
      {TABS.map(([href, label]) => {
        const current = href === "/curadoria" ? path === href : path.startsWith(href);
        return <Link key={href} href={href} aria-current={current ? "page" : undefined}>{label}</Link>;
      })}
    </nav>
  );
}

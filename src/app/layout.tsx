import type { Metadata } from "next";
import { Baloo_2, Figtree } from "next/font/google";
import Link from "next/link";
import { Umbrella } from "@/components/umbrella";
import { getProfile } from "@/lib/supabase-server";
import "./globals.css";

const baloo = Baloo_2({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-baloo" });
const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });

export const metadata: Metadata = {
  title: { default: "Bora | Ajude um projeto perto de você", template: "%s | Bora" },
  description: "Projetos sociais do Grande Recife, escolhidos a dedo, para doar tempo ou dinheiro.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  return (
    <html lang="pt-BR" className={`${baloo.variable} ${figtree.variable}`}>
      <body>
        <header className="top">
          <div className="wrap">
            <Link href="/" className="brand"><Umbrella />Bora</Link>
            <nav>
              {profile?.is_curator && <Link href="/curadoria">Curadoria</Link>}
              {profile ? <><Link href="/minhas">Minhas</Link><Link href="/conta">Conta</Link></> : <Link href="/entrar">Entrar</Link>}
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="foot-site">
          <div className="wrap row between">
            <span>Projetos verificados pela nossa curadoria.</span>
            <span className="row"><Link href="/aplicar">Inscreva seu projeto</Link><Link href="/privacidade">Privacidade</Link></span>
          </div>
        </footer>
      </body>
    </html>
  );
}

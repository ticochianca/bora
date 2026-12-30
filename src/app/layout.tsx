import type { Metadata } from "next";
import { Figtree, Lexend } from "next/font/google";
import Link from "next/link";
import { Clasp } from "@/components/clasp";
import { getProfile } from "@/lib/supabase-server";
import "./globals.css";

const lexend = Lexend({ subsets: ["latin"], variable: "--font-lexend" });
const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });

export const metadata: Metadata = {
  title: { default: "Dar a Mão | Ajude um projeto perto de você", template: "%s | Dar a Mão" },
  description: "Projetos sociais do Grande Recife, verificados um a um, para doar tempo ou dinheiro.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  return (
    <html lang="pt-BR" className={`${lexend.variable} ${figtree.variable}`}>
      <body>
        <header className="top">
          <div className="wrap">
            <Link href="/" className="brand"><Clasp />Dar a Mão</Link>
            <nav>
              {profile?.is_curator && <Link href="/curadoria">Curadoria</Link>}
              {profile ? <><Link href="/minhas">Minhas</Link><Link href="/conta">Conta</Link></> : <Link href="/entrar">Entrar</Link>}
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="foot-site">
          <div className="wrap row between">
            <span>Dar a Mão. Todo projeto passa pela nossa curadoria.</span>
            <span className="row"><Link href="/aplicar">Inscreva seu projeto</Link><Link href="/privacidade">Privacidade</Link></span>
          </div>
        </footer>
      </body>
    </html>
  );
}

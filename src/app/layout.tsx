import type { Metadata } from "next";
import { Merriweather_Sans } from "next/font/google";
import Link from "next/link";
import { Clasp } from "@/components/clasp";
import { TopLink } from "@/components/nav";
import { Notice } from "@/components/notice";
import { CONTACT, contactLink, MONEY } from "@/lib/shared";
import { getProfile } from "@/lib/supabase-server";
import "./globals.css";

const merriweather = Merriweather_Sans({ subsets: ["latin"], variable: "--font-merriweather" });

export const metadata: Metadata = {
  title: { default: "Dar a Mão | Ajude um projeto perto de você", template: "%s | Dar a Mão" },
  description: `Projetos sociais do Grande Recife, verificados um a um, para doar ${MONEY ? "tempo ou dinheiro" : "seu tempo"}.`,
  openGraph: { siteName: "Dar a Mão", locale: "pt_BR", type: "website", images: [{ url: "/og/inicio.png", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  return (
    <html lang="pt-BR" className={merriweather.variable}>
      <body>
        <a href="#conteudo" className="skip">Pular para o conteúdo</a>
        <header className="top">
          <div className="wrap">
            <Link href="/" className="brand"><Clasp />Dar a Mão</Link>
            <nav aria-label="Menu">
              {profile?.is_curator && <TopLink href="/curadoria">Curadoria</TopLink>}
              {profile ? <><TopLink href="/minhas">Participações</TopLink><TopLink href="/conta">Conta</TopLink></> : <TopLink href="/entrar">Entrar</TopLink>}
            </nav>
          </div>
        </header>
        <main id="conteudo" tabIndex={-1}>{children}</main>
        <footer className="foot-site">
          <div className="wrap row between">
            <span>Dar a Mão. Todo projeto passa pela nossa curadoria.</span>
            <span className="row"><Link href="/aplicar">Inscreva seu projeto</Link><Link href="/privacidade">Privacidade</Link>{CONTACT && <a href={contactLink()}>Falar com a curadoria</a>}</span>
          </div>
        </footer>
        <Notice />
      </body>
    </html>
  );
}

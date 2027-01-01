import type { Metadata } from "next";
import { CONTACT, contactLink, MONEY } from "@/lib/shared";

export const metadata: Metadata = { title: "Privacidade" };

export default function PrivacyPage() {
  return (
    <div className="narrow page stack">
      <h1>Privacidade</h1>
      <div className="policy">
      <h2>O que guardamos</h2>
      <p>Seu e-mail, nome, WhatsApp, foto (se você enviar), inscrições, relatos{MONEY ? ", recomendações e a marcação de que doou. Não guardamos valores de doações." : " e recomendações."}</p>
      <h2>Quem vê</h2>
      <p>Qualquer visitante vê os projetos, os relatos sem o nome de quem escreveu e os totais. Quem tem conta também vê o nome e a foto de quem vai a cada data e o nome de quem escreveu os relatos.</p>
      <p>Seu WhatsApp aparece só para a curadoria e para a instituição do projeto em que você se inscreveu. Uma foto enviada com um relato é pública.</p>
      <h2>Como sair</h2>
      <p>Para corrigir ou apagar seus dados, {CONTACT ? <a href={contactLink()}>fale com a curadoria</a> : "fale com a pessoa da curadoria que te convidou"}. Apagar a conta remove também inscrições, relatos e recomendações.</p>
      <h2>Serviços que usamos</h2>
      <p>Os dados ficam no Supabase e o site roda na Vercel, ambos com servidores nos Estados Unidos. Se você entrar com o Google, recebemos dele seu nome, e-mail e foto.</p>
      </div>
    </div>
  );
}

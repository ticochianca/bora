import type { Metadata } from "next";
import { ActionForm } from "@/components/form";
import { apply } from "@/lib/actions";
import { CITIES } from "@/lib/shared";

export const metadata: Metadata = { title: "Inscreva seu projeto" };

export default function ApplyPage() {
  return (
    <div className="narrow page stack">
      <h1>Inscreva seu projeto</h1>
      <p>Conhecemos cada projeto antes de publicar. Conte quem são vocês e a curadoria entra em contato.</p>
      <div className="box">
        <ActionForm action={apply} label="Enviar pedido" after="hide">
          <label>Nome do projeto<input name="name" minLength={2} maxLength={100} required /></label>
          <label>O que vocês fazem?<textarea name="what" minLength={10} maxLength={1000} required /></label>
          <div className="two">
            <label>Cidade<select name="city" required defaultValue=""><option value="" disabled>Escolha</option>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label>Bairro<input name="neighborhood" maxLength={80} required /></label>
          </div>
          <div className="two">
            <label>Seu nome<input name="contact_name" autoComplete="name" minLength={2} maxLength={80} required /></label>
            <label>WhatsApp<input name="whatsapp" type="tel" placeholder="(81) 98888-7777" autoComplete="tel-national" required /></label>
          </div>
          <label>Instagram (opcional)<input name="instagram" maxLength={60} placeholder="@seuprojeto" /></label>
          <label className="hidden" aria-hidden="true">Site<input name="site" tabIndex={-1} autoComplete="off" /></label>
          <p className="small muted">Só a curadoria vê estes dados.</p>
        </ActionForm>
      </div>
    </div>
  );
}

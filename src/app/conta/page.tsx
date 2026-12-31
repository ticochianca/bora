import type { Metadata } from "next";
import { Avatar } from "@/components/bits";
import { ActionForm, PhotoField } from "@/components/form";
import { saveProfile, signOut } from "@/lib/actions";
import { safeNext, showWhatsapp } from "@/lib/shared";
import { isReady, requireProfile } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Sua conta" };

export default async function AccountPage({ searchParams }: PageProps<"/conta">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const me = await requireProfile("/conta");
  const ready = isReady(me);
  return (
    <div className="narrow page stack">
      <h1>{ready ? "Sua conta" : "Falta pouco"}</h1>
      <p>{ready ? "Mantenha seu WhatsApp em dia para as instituições falarem com você." : "Precisamos disto para as instituições combinarem os detalhes com você."}</p>
      <div className="box">
        <ActionForm action={saveProfile} label="Salvar" fields={{ next }}>
          <label>Nome<input name="name" defaultValue={me.name ?? ""} autoComplete="name" maxLength={80} required /></label>
          <label>WhatsApp <small>Só a curadoria e as instituições em que você se inscrever veem.</small>
            <input name="whatsapp" type="tel" defaultValue={me.whatsapp ? showWhatsapp(me.whatsapp) : ""} placeholder="(81) 98888-7777" autoComplete="tel-national" required />
          </label>
          {(me.avatar_path || me.avatar_url) && <div className="row"><Avatar name={me.name ?? ""} path={me.avatar_path} url={me.avatar_url} /><span className="small muted">Sua foto atual</span></div>}
          <PhotoField folder={`users/${me.id}`} label={me.avatar_path || me.avatar_url ? "Trocar foto (opcional)" : "Foto (opcional)"} />
          {!me.adult_confirmed_at && <label className="check"><input type="checkbox" name="adult" required />Tenho 18 anos ou mais</label>}
        </ActionForm>
      </div>
      <form action={signOut}><button className="btn quiet" style={{ justifySelf: "start" }}>Sair da conta</button></form>
    </div>
  );
}

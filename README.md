# Dar a Mão

Vitrine de projetos sociais do Grande Recife, escolhidos por curadoria, para doar tempo.

A doação de dinheiro está pronta, mas oculta: para trazer de volta, mude `MONEY` para `true` em `src/lib/shared.ts`.

O projeto nasceu como "Bora", e o repositório, a Vercel e o Supabase ainda usam esse nome.

Next.js na Vercel, com banco, login e fotos no Supabase. O site usa só a chave pública: as regras de acesso ficam em `supabase/migrations` (RLS e funções).

## Rodar no computador

Precisa de Node 22+ e Docker.

```
npm install
npx supabase start        # banco local, com os projetos de exemplo
cp .env.example .env.local # preencha com API_URL e PUBLISHABLE_KEY do comando acima
npm run dev
```

Os e-mails de login locais chegam em http://127.0.0.1:54324. Use http://localhost:3000 no navegador.

`npx supabase test db` testa as regras de acesso.

## Tarefas de quem administra

Dar acesso de curadoria à primeira pessoa (depois, pela página Curadoria > Pessoas):

```sql
update public.profiles set is_curator = true
where id = (select id from auth.users where email = 'pessoa@exemplo.com');
```

Tirar os projetos de exemplo do ar:

```sql
update public.projects set status = 'archived' where is_example;
```

## Ligar o login em produção (painel do Supabase)

1. **Authentication > URL Configuration:** Site URL com o endereço do site, e `https://ENDERECO/**` em Redirect URLs.
2. **Authentication > Emails > SMTP Settings:** `smtp.gmail.com`, porta 465, o Gmail do Dar a Mão e uma senha de app. Sem isso, só membros da organização no Supabase recebem o link.
3. **Authentication > Emails > Templates:** cole `supabase/templates/entrar.html` em "Magic link" e em "Confirm sign up". Assim o link abre em qualquer navegador, e não só naquele em que foi pedido.
4. **Google:** crie um cliente OAuth do tipo "Web" no Google Cloud, com `https://PROJETO.supabase.co/auth/v1/callback` como URI de redirecionamento, e cole o ID e a chave em **Authentication > Sign In / Providers > Google**. O botão aparece no site em cerca de um minuto.

-- Projetos fictícios para demonstração. Todos aparecem com o selo "Exemplo".
-- Para tirar do ar: update public.projects set status = 'archived' where is_example;
with p as (
  insert into public.projects (slug, name, summary, description, cause, city, neighborhood, accepts_time, accepts_money, pix_key, status, is_example) values
  ('exemplo-sopao-do-centro', 'Sopão do Centro', 'Preparar e servir jantar para quem vive na rua, aos sábados.',
   E'Um grupo cozinha à tarde e sai para servir no começo da noite.\n\nNão precisa saber cozinhar: tem trabalho para quem corta legumes, monta marmita, dirige ou só conversa.',
   'alimentacao', 'Recife', 'Santo Antônio', true, true, 'exemplo-nao-doar', 'published', true),
  ('exemplo-tarde-com-os-avos', 'Tarde com os Avós', 'Visita, música e dominó em uma casa de repouso.',
   E'A visita dura duas horas. Quem toca algum instrumento é muito bem-vindo.\n\nA casa recebe poucas pessoas por vez para não cansar os moradores.',
   'idosos', 'Olinda', 'Casa Caiada', true, false, null, 'published', true),
  ('exemplo-mare-limpa', 'Maré Limpa', 'Mutirão para tirar lixo do mangue e replantar mudas.',
   E'Leve roupa que possa sujar, tênis velho, chapéu e água. Luvas e sacos ficam por conta do projeto.',
   'meio-ambiente', 'Recife', 'Pina', true, true, 'exemplo-nao-doar', 'published', true),
  ('exemplo-patas-de-piedade', 'Patas de Piedade', 'Abrigo de cães e gatos resgatados que vive de doações.',
   E'As doações pagam ração, vacina e castração. Quem quiser passear com os cães combina direto com a responsável.',
   'animais', 'Jaboatão dos Guararapes', 'Piedade', true, true, 'exemplo-nao-doar', 'published', true),
  ('exemplo-leitura-na-praca', 'Leitura na Praça', 'Contar histórias para crianças em uma manhã de domingo.',
   E'Cada pessoa lê para um grupo pequeno. Os livros já estão lá, e você pode levar o seu preferido.',
   'criancas', 'Camaragibe', 'Timbi', true, false, null, 'published', true)
  returning id, slug
), c as (
  insert into public.project_contacts (project_id, contact_name, whatsapp)
  select id, 'Contato de exemplo', '5581900000000' from p
)
insert into public.events (project_id, starts_at, location, notes, is_limited, capacity)
select p.id, (date_trunc('day', now() at time zone 'America/Recife') + d.offs) at time zone 'America/Recife', d.loc, d.notes, d.lim, d.cap
from p join (values
  ('exemplo-sopao-do-centro', interval '11 days 16 hours', 'Rua do Imperador, Santo Antônio', 'Chegar com 10 minutos de antecedência.', false, null::int),
  ('exemplo-sopao-do-centro', interval '18 days 16 hours', 'Rua do Imperador, Santo Antônio', '', false, null),
  ('exemplo-tarde-com-os-avos', interval '12 days 14 hours', 'Casa Caiada, Olinda', 'Evite perfume forte.', true, 6),
  ('exemplo-mare-limpa', interval '19 days 7 hours', 'Pina, Recife', 'Leve água e chapéu.', false, null),
  ('exemplo-leitura-na-praca', interval '26 days 9 hours', 'Praça de Timbi, Camaragibe', '', true, 10)
) as d(slug, offs, loc, notes, lim, cap) on d.slug = p.slug;

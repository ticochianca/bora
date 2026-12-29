-- Regras de acesso. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(26);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@ex.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@ex.com');
update public.profiles set name = 'Ana', whatsapp = '5581988887777', adult_confirmed_at = now() where id = '00000000-0000-0000-0000-00000000000a';
insert into public.projects (id, slug, name, summary, cause, city, status, accepts_time) values
  ('10000000-0000-0000-0000-000000000001', 't-pub', 'Pub', 's', 'outras', 'Recife', 'published', true),
  ('10000000-0000-0000-0000-000000000002', 't-rasc', 'Rasc', 's', 'outras', 'Recife', 'draft', true);
insert into public.project_contacts values ('10000000-0000-0000-0000-000000000001', 'Resp', '5581999990000');
insert into public.events (id, project_id, starts_at, is_limited) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', now() + interval '5 days', true),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', now() + interval '6 days', true),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', now() + interval '6 days', false);
update public.event_links set token = '30000000-0000-0000-0000-000000000001' where event_id = '20000000-0000-0000-0000-000000000001';
update public.event_links set token = '30000000-0000-0000-0000-000000000002' where event_id = '20000000-0000-0000-0000-000000000002';

-- Visitante
set local role anon;
select is((select count(*)::int from public.projects where slug like 't-%'), 1, 'visitante só vê publicado');
select is((select count(*)::int from public.events where project_id = '10000000-0000-0000-0000-000000000002'), 0, 'data de rascunho fica escondida');
select throws_ok('select * from public.profiles', '42501', null, 'visitante não lê perfis');
select throws_ok('select * from public.signups', '42501', null, 'visitante não lê inscrições');
select throws_ok('select * from public.project_contacts', '42501', null, 'visitante não lê contatos');
select throws_ok('select * from public.event_links', '42501', null, 'visitante não lê links');
select throws_ok('select * from public.applications', '42501', null, 'visitante não lê candidaturas');
select throws_ok($$select public.join_event('20000000-0000-0000-0000-000000000001')$$, '42501', null, 'visitante não se inscreve');
select throws_ok($$select * from public.project_people('10000000-0000-0000-0000-000000000001')$$, '42501', null, 'visitante não vê quem vai');

-- Ana, com conta
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from public.profiles), 1, 'só vê o próprio perfil');
select throws_ok('update public.profiles set is_curator = true', '42501', null, 'não vira curadora sozinha');
select throws_ok($$insert into public.signups (user_id, project_id, status) values ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'confirmed')$$, '42501', null, 'não grava inscrição direto');
select throws_ok($$insert into public.projects (slug, name, summary, cause, city) values ('t-x', 'Xx', 's', 'outras', 'Recife')$$, '42501', null, 'não cria projeto');
select is(public.join_event('20000000-0000-0000-0000-000000000001')::text, 'pending', 'vaga limitada fica pendente');
select throws_ok($$select public.join_event('20000000-0000-0000-0000-000000000001')$$, 'P0001', 'ja_inscrito', 'não se inscreve duas vezes');
select throws_ok($$select public.join_event('20000000-0000-0000-0000-000000000003')$$, 'P0001', 'data_indisponivel', 'não entra em rascunho');
select is((select count(*)::int from public.project_contacts), 0, 'pendente não vê contato');
select is((select count(*)::int from public.event_links), 0, 'participante não vê o link da instituição');
select throws_ok($$select public.curator_answer((select id from public.signups), true)$$, 'P0001', 'sem_permissao', 'não confirma a si mesma');
select throws_ok($$select public.set_recommendation('10000000-0000-0000-0000-000000000001', true)$$, 'P0001', 'so_quem_participou', 'não recomenda sem participar');
select throws_ok($$select public.report_attendance((select id from public.signups), true)$$, 'P0001', 'nao_pode_responder', 'não diz que foi antes da hora');

-- Bia, sem perfil completo
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$select public.join_event('20000000-0000-0000-0000-000000000001')$$, 'P0001', 'perfil_incompleto', 'perfil incompleto não se inscreve');
select is((select count(*)::int from public.signups), 0, 'não vê inscrição dos outros');

-- Instituição, só com o link
reset role;
select set_config('t.signup', (select id::text from public.signups where user_id = '00000000-0000-0000-0000-00000000000a'), true);
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$select public.answer_request('30000000-0000-0000-0000-000000000002', current_setting('t.signup')::uuid, true)$$, 'P0001', 'pedido_indisponivel', 'link de outra data não confirma');
select lives_ok($$select public.answer_request('30000000-0000-0000-0000-000000000001', current_setting('t.signup')::uuid, true)$$, 'link certo confirma');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from public.project_contacts), 1, 'confirmada vê o contato');

select * from finish();
rollback;

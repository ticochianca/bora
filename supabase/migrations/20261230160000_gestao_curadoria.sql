-- Gestão pelos curadores: tipo de aprovação das vagas e acesso de curadoria.

create type public.approval_mode as enum ('auto', 'institution', 'curator');

-- No projeto é o padrão para as próximas datas; em cada data, a regra que vale.
alter table public.projects add column approval public.approval_mode not null default 'auto';
alter table public.events add column approval public.approval_mode not null default 'auto';
update public.events set approval = 'institution' where is_limited;
update public.projects p set approval = 'institution'
  where exists (select 1 from public.events e where e.project_id = p.id and e.is_limited);
alter table public.events drop column is_limited; -- leva junto a regra que a ligava a capacity
alter table public.events add check (approval <> 'auto' or capacity is null);

create or replace function public.join_event(p_event uuid, p_companions integer default 0) returns public.signup_status
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.require_ready_profile();
  v_event public.events;
  v_auto boolean;
begin
  select e.* into v_event from public.events e
    join public.projects p on p.id = e.project_id
    where e.id = p_event and p.status = 'published' and p.accepts_time
      and e.cancelled_at is null and e.starts_at > now();
  if not found then raise exception 'data_indisponivel'; end if;

  v_auto := v_event.approval = 'auto';
  insert into public.signups (user_id, project_id, event_id, companions, status, decided_by, decided_at)
  values (v_user, v_event.project_id, p_event, p_companions,
    case when v_auto then 'confirmed' else 'pending' end::public.signup_status,
    case when v_auto then 'auto' end, case when v_auto then now() end);
  return case when v_auto then 'confirmed' else 'pending' end::public.signup_status;
exception when unique_violation then raise exception 'ja_inscrito';
end $$;

-- Ninguém tira o próprio acesso: assim sempre sobra pelo menos uma pessoa na curadoria.
create function public.set_curator(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_curator() then raise exception 'sem_permissao'; end if;
  if p_user = auth.uid() then raise exception 'proprio_acesso'; end if;
  update public.profiles set is_curator = p_on where id = p_user;
  if not found then raise exception 'pessoa_nao_encontrada'; end if;
end $$;
revoke execute on function public.set_curator(uuid, boolean) from public, anon, authenticated;
grant execute on function public.set_curator(uuid, boolean) to authenticated;

-- Recomendação aberta a quem tem conta. O site mostra quantos desses já participaram ou doaram.
create or replace function public.set_recommendation(p_project uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.require_ready_profile();
begin
  if not p_on then
    delete from public.recommendations where user_id = v_user and project_id = p_project;
    return;
  end if;
  if not exists (select 1 from public.projects where id = p_project and status = 'published') then
    raise exception 'projeto_indisponivel';
  end if;
  insert into public.recommendations (user_id, project_id) values (v_user, p_project) on conflict do nothing;
end $$;

create or replace function public.set_donated(p_project uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.require_ready_profile();
begin
  if not p_on then
    delete from public.donations where user_id = v_user and project_id = p_project;
    return;
  end if;
  if not exists (select 1 from public.projects where id = p_project and status = 'published' and accepts_money) then
    raise exception 'projeto_indisponivel';
  end if;
  insert into public.donations (user_id, project_id) values (v_user, p_project) on conflict do nothing;
end $$;

drop function public.project_stats();
create function public.project_stats() returns table (
  project_id uuid, recommendations bigint, experienced bigint, donors bigint, participants bigint, next_date timestamptz
)
language sql stable security definer set search_path = '' as $$
  select p.id,
    (select count(*) from public.recommendations r where r.project_id = p.id),
    (select count(*) from public.recommendations r where r.project_id = p.id and (
      exists (select 1 from public.signups s where s.user_id = r.user_id and s.project_id = p.id and s.attended)
      or exists (select 1 from public.donations d where d.user_id = r.user_id and d.project_id = p.id))),
    (select count(*) from public.donations d where d.project_id = p.id),
    (select count(*) from public.signups s where s.project_id = p.id and s.attended),
    (select min(e.starts_at) from public.events e where e.project_id = p.id and e.cancelled_at is null and e.starts_at > now())
  from public.projects p where p.status = 'published';
$$;
revoke execute on function public.project_stats() from public;
grant execute on function public.project_stats() to anon, authenticated;

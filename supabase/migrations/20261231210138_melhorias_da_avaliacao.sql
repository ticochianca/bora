-- 1. Relato só com foto também vale. Antes ele se perdia sem aviso.
-- 2. A instituição pode confirmar alguém que recusou sem querer.
-- 3. Datas ganham hora de término, vagas ocupadas ficam visíveis e a curadoria registra quem já avisou.

alter table public.stories drop constraint stories_body_check;
alter table public.stories add constraint stories_body_check
  check (char_length(body) between 3 and 1000 or (body = '' and photo_path is not null));

create or replace function public.report_attendance(
  p_signup uuid, p_attended boolean, p_story text default null,
  p_photo_path text default null, p_recommend boolean default false
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_signup public.signups;
  v_story text := trim(coalesce(p_story, ''));
begin
  select s.* into v_signup from public.signups s
    left join public.events e on e.id = s.event_id
    where s.id = p_signup and s.user_id = auth.uid() and s.attended is null
      and (s.status = 'interest' or (s.status = 'confirmed' and e.starts_at <= now() and e.cancelled_at is null))
    for update of s;
  if not found then raise exception 'nao_pode_responder'; end if;
  if p_photo_path is not null and p_photo_path not like 'users/' || auth.uid()::text || '/%' then
    raise exception 'foto_invalida';
  end if;
  if p_attended and char_length(v_story) between 1 and 2 then raise exception 'relato_curto'; end if;

  update public.signups set attended = p_attended where id = p_signup;
  if p_attended and (v_story <> '' or p_photo_path is not null) then
    insert into public.stories (signup_id, user_id, project_id, body, photo_path)
    values (p_signup, v_signup.user_id, v_signup.project_id, v_story, p_photo_path);
  end if;
  if p_attended and p_recommend then
    insert into public.recommendations (user_id, project_id)
    values (v_signup.user_id, v_signup.project_id) on conflict do nothing;
  end if;
end $$;

create or replace function public.answer_request(p_token uuid, p_signup uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.signups s
  set status = case when p_accept then 'confirmed' else 'declined' end::public.signup_status,
      decided_by = 'institution', decided_at = now()
  from public.event_links l join public.events e on e.id = l.event_id
  where l.token = p_token and s.event_id = l.event_id and s.id = p_signup
    -- Desfaz só a recusa que a própria instituição deu.
    and (s.status = 'pending' or (p_accept and s.status = 'declined' and s.decided_by = 'institution'))
    and e.cancelled_at is null and e.starts_at > now();
  if not found then raise exception 'pedido_indisponivel'; end if;
end $$;

alter table public.events add column ends_at timestamptz check (ends_at > starts_at);

-- O nome fica em texto: uma segunda ligação com profiles deixaria ambíguas as consultas que já existem.
alter table public.signups add column notified_at timestamptz, add column notified_by text;

-- Só o total de vagas ocupadas, sem dizer por quem.
create function public.event_seats(p_project uuid) returns table (event_id uuid, taken bigint)
language sql stable security definer set search_path = '' as $$
  select e.id, coalesce(sum(1 + s.companions), 0)
  from public.events e
  join public.projects p on p.id = e.project_id
  left join public.signups s on s.event_id = e.id and s.status = 'confirmed'
  where e.project_id = p_project and p.status = 'published' and e.cancelled_at is null and e.starts_at > now()
  group by e.id;
$$;

create function public.mark_notified(p_signups uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_curator() then raise exception 'sem_permissao'; end if;
  update public.signups
  set notified_at = now(), notified_by = (select name from public.profiles where id = auth.uid())
  where id = any (p_signups);
end $$;

revoke execute on function public.event_seats(uuid), public.mark_notified(uuid[]) from public, anon, authenticated;
grant execute on function public.event_seats(uuid) to anon, authenticated;
grant execute on function public.mark_notified(uuid[]) to authenticated;

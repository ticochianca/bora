-- Bora: vitrine curada de projetos de voluntariado e doação.
-- O app usa só a chave pública: toda regra de acesso mora aqui (RLS + funções).

create type public.signup_status as enum ('interest', 'pending', 'confirmed', 'declined', 'cancelled');
create type public.application_status as enum ('analyzing', 'approved', 'rejected');
create type public.project_status as enum ('draft', 'published', 'archived');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text check (char_length(name) between 2 and 80),
  whatsapp text check (whatsapp ~ '^[0-9]{10,13}$'),
  avatar_path text check (avatar_path is null or avatar_path like 'users/' || id::text || '/%'),
  avatar_url text,
  adult_confirmed_at timestamptz,
  is_curator boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 100),
  summary text not null check (char_length(summary) <= 200),
  description text not null default '',
  cause text not null check (cause in ('criancas', 'idosos', 'animais', 'alimentacao', 'meio-ambiente', 'outras')),
  city text not null,
  neighborhood text,
  accepts_time boolean not null default true,
  accepts_money boolean not null default false,
  pix_key text,
  donation_url text check (donation_url ~ '^https://'),
  photo_path text,
  status public.project_status not null default 'draft',
  is_example boolean not null default false,
  created_at timestamptz not null default now(),
  check (accepts_time or accepts_money),
  check (not accepts_money or pix_key is not null or donation_url is not null)
);

-- Separado de projects porque o contato só aparece para quem se inscreveu.
create table public.project_contacts (
  project_id uuid primary key references public.projects (id) on delete cascade,
  contact_name text not null,
  whatsapp text not null check (whatsapp ~ '^[0-9]{10,13}$')
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  starts_at timestamptz not null,
  location text not null default '',
  notes text not null default '',
  is_limited boolean not null default false,
  capacity integer check (capacity > 0),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  check (is_limited or capacity is null)
);
create index events_project_idx on public.events (project_id, starts_at);

-- O link de confirmação da instituição. Só a curadoria lê.
create table public.event_links (
  event_id uuid primary key references public.events (id) on delete cascade,
  token uuid not null unique default gen_random_uuid()
);

create table public.signups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  event_id uuid references public.events (id) on delete cascade,
  companions integer not null default 0 check (companions between 0 and 10),
  status public.signup_status not null,
  decided_by text check (decided_by in ('auto', 'institution', 'curator')),
  decided_at timestamptz,
  attended boolean,
  created_at timestamptz not null default now()
);
create unique index signups_one_per_event on public.signups (user_id, event_id)
  where event_id is not null and status <> 'cancelled';
create unique index signups_one_interest on public.signups (user_id, project_id)
  where event_id is null and status <> 'cancelled' and attended is null;
create index signups_event_idx on public.signups (event_id);
create index signups_project_idx on public.signups (project_id);

create table public.donations (
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index donations_project_idx on public.donations (project_id);

create table public.recommendations (
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index recommendations_project_idx on public.recommendations (project_id);

create table public.saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index saves_project_idx on public.saves (project_id);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  signup_id uuid not null unique references public.signups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  body text not null check (char_length(body) between 3 and 1000),
  photo_path text,
  removed_at timestamptz,
  created_at timestamptz not null default now()
);
create index stories_project_idx on public.stories (project_id, created_at desc);
create index stories_user_idx on public.stories (user_id);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  what text not null check (char_length(what) between 10 and 1000),
  city text not null check (char_length(city) <= 60),
  neighborhood text not null check (char_length(neighborhood) <= 80),
  contact_name text not null check (char_length(contact_name) between 2 and 80),
  contact_whatsapp text not null check (contact_whatsapp ~ '^[0-9]{10,13}$'),
  instagram text check (char_length(instagram) <= 60),
  status public.application_status not null default 'analyzing',
  created_at timestamptz not null default now()
);

-- Gatilhos -----------------------------------------------------------------

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), 80);
begin
  insert into public.profiles (id, name, avatar_url)
  values (new.id, case when char_length(v_name) >= 2 then v_name end, new.raw_user_meta_data ->> 'avatar_url');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.handle_new_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.event_links (event_id) values (new.id);
  return new;
end $$;
create trigger on_event_created after insert on public.events
  for each row execute function public.handle_new_event();

-- Apoio --------------------------------------------------------------------

create function public.is_curator() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and is_curator);
$$;

create function public.has_contact_access(p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.signups
    where project_id = p_project and user_id = (select auth.uid()) and status in ('interest', 'confirmed')
  );
$$;

create function public.require_ready_profile() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and name is not null and whatsapp is not null and adult_confirmed_at is not null
  ) then
    raise exception 'perfil_incompleto';
  end if;
  return auth.uid();
end $$;

-- Ações de quem participa ---------------------------------------------------

create function public.join_event(p_event uuid, p_companions integer default 0) returns public.signup_status
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.require_ready_profile();
  v_event public.events;
  v_status public.signup_status;
begin
  select e.* into v_event from public.events e
    join public.projects p on p.id = e.project_id
    where e.id = p_event and p.status = 'published' and p.accepts_time
      and e.cancelled_at is null and e.starts_at > now();
  if not found then raise exception 'data_indisponivel'; end if;

  v_status := case when v_event.is_limited then 'pending' else 'confirmed' end;
  insert into public.signups (user_id, project_id, event_id, companions, status, decided_by, decided_at)
  values (v_user, v_event.project_id, p_event, p_companions, v_status,
    case when v_event.is_limited then null else 'auto' end,
    case when v_event.is_limited then null else now() end);
  return v_status;
exception when unique_violation then raise exception 'ja_inscrito';
end $$;

create function public.express_interest(p_project uuid, p_companions integer default 0) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.require_ready_profile();
begin
  if not exists (select 1 from public.projects where id = p_project and status = 'published' and accepts_time) then
    raise exception 'projeto_indisponivel';
  end if;
  insert into public.signups (user_id, project_id, companions, status)
  values (v_user, p_project, p_companions, 'interest');
exception when unique_violation then raise exception 'ja_inscrito';
end $$;

create function public.cancel_signup(p_signup uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.signups s set status = 'cancelled'
  where s.id = p_signup and s.user_id = auth.uid()
    and s.status in ('interest', 'pending', 'confirmed') and s.attended is null
    and (s.event_id is null or exists (select 1 from public.events e where e.id = s.event_id and e.starts_at > now()));
  if not found then raise exception 'nao_pode_cancelar'; end if;
end $$;

-- "Você foi? Como foi?" Quem marcou interesse combina por fora, então pode responder a qualquer hora.
create function public.report_attendance(
  p_signup uuid, p_attended boolean, p_story text default null,
  p_photo_path text default null, p_recommend boolean default false
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_signup public.signups;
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

  update public.signups set attended = p_attended where id = p_signup;
  if p_attended and char_length(trim(coalesce(p_story, ''))) >= 3 then
    insert into public.stories (signup_id, user_id, project_id, body, photo_path)
    values (p_signup, v_signup.user_id, v_signup.project_id, trim(p_story), p_photo_path);
  end if;
  if p_attended and p_recommend then
    insert into public.recommendations (user_id, project_id)
    values (v_signup.user_id, v_signup.project_id) on conflict do nothing;
  end if;
end $$;

create function public.set_recommendation(p_project uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not p_on then
    delete from public.recommendations where user_id = auth.uid() and project_id = p_project;
    return;
  end if;
  if not exists (select 1 from public.signups where user_id = auth.uid() and project_id = p_project and attended)
     and not exists (select 1 from public.donations where user_id = auth.uid() and project_id = p_project) then
    raise exception 'so_quem_participou';
  end if;
  insert into public.recommendations (user_id, project_id) values (auth.uid(), p_project) on conflict do nothing;
end $$;

create function public.set_donated(p_project uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.require_ready_profile();
begin
  if not p_on then
    delete from public.donations where user_id = v_user and project_id = p_project;
    -- Sem doação nem participação, a recomendação perde o lastro.
    delete from public.recommendations r where r.user_id = v_user and r.project_id = p_project
      and not exists (select 1 from public.signups s where s.user_id = v_user and s.project_id = p_project and s.attended);
    return;
  end if;
  if not exists (select 1 from public.projects where id = p_project and status = 'published' and accepts_money) then
    raise exception 'projeto_indisponivel';
  end if;
  insert into public.donations (user_id, project_id) values (v_user, p_project) on conflict do nothing;
end $$;

create function public.submit_application(
  p_name text, p_what text, p_city text, p_neighborhood text,
  p_contact_name text, p_contact_whatsapp text, p_instagram text default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.applications where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'muitas_candidaturas';
  end if;
  insert into public.applications (name, what, city, neighborhood, contact_name, contact_whatsapp, instagram)
  values (trim(p_name), trim(p_what), p_city, trim(p_neighborhood), trim(p_contact_name), p_contact_whatsapp, nullif(trim(p_instagram), ''));
end $$;

-- Leitura pública sem expor pessoas ------------------------------------------

create function public.project_stats() returns table (
  project_id uuid, recommendations bigint, donors bigint, participants bigint, next_date timestamptz
)
language sql stable security definer set search_path = '' as $$
  select p.id,
    (select count(*) from public.recommendations r where r.project_id = p.id),
    (select count(*) from public.donations d where d.project_id = p.id),
    (select count(*) from public.signups s where s.project_id = p.id and s.attended),
    (select min(e.starts_at) from public.events e where e.project_id = p.id and e.cancelled_at is null and e.starts_at > now())
  from public.projects p where p.status = 'published';
$$;

-- Nomes só para quem tem conta.
create function public.project_people(p_project uuid) returns table (
  event_id uuid, name text, avatar_path text, avatar_url text, companions integer
)
language sql stable security definer set search_path = '' as $$
  select s.event_id, pr.name, pr.avatar_path, pr.avatar_url, s.companions
  from public.signups s
  join public.profiles pr on pr.id = s.user_id
  join public.events e on e.id = s.event_id
  join public.projects p on p.id = s.project_id
  where auth.uid() is not null and s.project_id = p_project and s.status = 'confirmed'
    and p.status = 'published' and e.cancelled_at is null and e.starts_at > now()
  order by s.created_at;
$$;

create function public.project_stories(p_project uuid) returns table (
  id uuid, body text, photo_path text, created_at timestamptz, author text
)
language sql stable security definer set search_path = '' as $$
  select st.id, st.body, st.photo_path, st.created_at, case when auth.uid() is not null then pr.name end
  from public.stories st
  join public.profiles pr on pr.id = st.user_id
  join public.projects p on p.id = st.project_id
  where st.project_id = p_project and st.removed_at is null and p.status = 'published'
  order by st.created_at desc limit 50;
$$;

-- Confirmação pela instituição, sem conta: quem tem o link responde ----------

create function public.event_requests(p_token uuid) returns table (
  project_name text, starts_at timestamptz, location text, capacity integer, is_open boolean,
  signup_id uuid, name text, whatsapp text, companions integer, status public.signup_status
)
language sql stable security definer set search_path = '' as $$
  select p.name, e.starts_at, e.location, e.capacity, e.cancelled_at is null and e.starts_at > now(),
    s.id, pr.name, case when s.status = 'confirmed' then pr.whatsapp end, s.companions, s.status
  from public.event_links l
  join public.events e on e.id = l.event_id
  join public.projects p on p.id = e.project_id
  left join public.signups s on s.event_id = e.id and s.status in ('pending', 'confirmed', 'declined')
  left join public.profiles pr on pr.id = s.user_id
  -- Depois do evento o link para de mostrar dados das pessoas.
  where l.token = p_token and e.starts_at > now() - interval '1 day'
  order by s.created_at;
$$;

create function public.answer_request(p_token uuid, p_signup uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.signups s
  set status = case when p_accept then 'confirmed' else 'declined' end::public.signup_status,
      decided_by = 'institution', decided_at = now()
  from public.event_links l join public.events e on e.id = l.event_id
  where l.token = p_token and s.event_id = l.event_id and s.id = p_signup and s.status = 'pending'
    and e.cancelled_at is null and e.starts_at > now();
  if not found then raise exception 'pedido_indisponivel'; end if;
end $$;

-- Curadoria -------------------------------------------------------------------

create function public.curator_answer(p_signup uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_curator() then raise exception 'sem_permissao'; end if;
  update public.signups
  set status = case when p_accept then 'confirmed' else 'declined' end::public.signup_status,
      decided_by = 'curator', decided_at = now()
  where id = p_signup and event_id is not null and status in ('pending', 'confirmed', 'declined') and attended is null;
  if not found then raise exception 'pedido_indisponivel'; end if;
end $$;

-- Permissões --------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_contacts enable row level security;
alter table public.events enable row level security;
alter table public.event_links enable row level security;
alter table public.signups enable row level security;
alter table public.donations enable row level security;
alter table public.recommendations enable row level security;
alter table public.saves enable row level security;
alter table public.stories enable row level security;
alter table public.applications enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select on public.projects, public.events to anon, authenticated;
grant insert, update on public.projects, public.events to authenticated;
grant select, insert, update on public.project_contacts to authenticated;
grant select on public.profiles, public.event_links, public.signups, public.donations, public.recommendations,
  public.stories, public.applications to authenticated;
grant update (name, whatsapp, avatar_path, adult_confirmed_at) on public.profiles to authenticated;
grant update (removed_at) on public.stories to authenticated;
grant update (status) on public.applications to authenticated;
grant select, insert, delete on public.saves to authenticated;

grant execute on function public.is_curator() to anon, authenticated;
grant execute on function public.has_contact_access(uuid) to authenticated;
grant execute on function public.project_stats(), public.project_stories(uuid),
  public.submit_application(text, text, text, text, text, text, text),
  public.event_requests(uuid), public.answer_request(uuid, uuid, boolean) to anon, authenticated;
grant execute on function public.project_people(uuid), public.join_event(uuid, integer),
  public.express_interest(uuid, integer), public.cancel_signup(uuid),
  public.report_attendance(uuid, boolean, text, text, boolean), public.set_recommendation(uuid, boolean),
  public.set_donated(uuid, boolean), public.curator_answer(uuid, boolean) to authenticated;

create policy "vê o próprio perfil; curadoria vê todos" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_curator()));
create policy "edita o próprio perfil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "publicados são públicos" on public.projects for select to anon, authenticated
  using (status = 'published' or (select public.is_curator()));
create policy "curadoria cria projetos" on public.projects for insert to authenticated with check ((select public.is_curator()));
create policy "curadoria edita projetos" on public.projects for update to authenticated
  using ((select public.is_curator())) with check ((select public.is_curator()));

create policy "contato para inscritos" on public.project_contacts for select to authenticated
  using ((select public.is_curator()) or public.has_contact_access(project_id));
create policy "curadoria cria contatos" on public.project_contacts for insert to authenticated with check ((select public.is_curator()));
create policy "curadoria edita contatos" on public.project_contacts for update to authenticated
  using ((select public.is_curator())) with check ((select public.is_curator()));

create policy "datas de projetos visíveis" on public.events for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_id));
create policy "curadoria cria datas" on public.events for insert to authenticated with check ((select public.is_curator()));
create policy "curadoria edita datas" on public.events for update to authenticated
  using ((select public.is_curator())) with check ((select public.is_curator()));

create policy "curadoria vê links" on public.event_links for select to authenticated using ((select public.is_curator()));

create policy "vê as próprias inscrições" on public.signups for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_curator()));
create policy "vê as próprias doações" on public.donations for select to authenticated using (user_id = (select auth.uid()));
create policy "vê as próprias recomendações" on public.recommendations for select to authenticated using (user_id = (select auth.uid()));

create policy "vê os próprios salvos" on public.saves for select to authenticated using (user_id = (select auth.uid()));
create policy "salva" on public.saves for insert to authenticated with check (user_id = (select auth.uid()));
create policy "deixa de salvar" on public.saves for delete to authenticated using (user_id = (select auth.uid()));

create policy "curadoria vê relatos" on public.stories for select to authenticated using ((select public.is_curator()));
create policy "curadoria remove relatos" on public.stories for update to authenticated
  using ((select public.is_curator())) with check ((select public.is_curator()));

create policy "curadoria vê candidaturas" on public.applications for select to authenticated using ((select public.is_curator()));
create policy "curadoria decide candidaturas" on public.applications for update to authenticated
  using ((select public.is_curator())) with check ((select public.is_curator()));

-- Fotos ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "cada um envia na própria pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (
    (storage.foldername(name))[1] = 'users' and (storage.foldername(name))[2] = (select auth.uid())::text
    or (storage.foldername(name))[1] = 'projects' and (select public.is_curator())
  ));

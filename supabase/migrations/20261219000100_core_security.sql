-- =============================================================================
-- GMAO TSP3 — 0100 : socle (profils, rôles, permissions, audit, paramètres)
-- Auteur : A.AZIMAT
-- =============================================================================
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create schema if not exists app;          -- fonctions internes (non exposées par l'API)
grant usage on schema app to authenticated, anon, service_role;

-- ---------------------------------------------------------------------------
-- Colonnes techniques communes : updated_at / updated_by / version
-- ---------------------------------------------------------------------------
create or replace function app.touch_row() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  if tg_op = 'UPDATE' then
    new.version := coalesce(old.version, 0) + 1;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  else
    new.created_by := coalesce(new.created_by, auth.uid());
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Profils (1 par compte Supabase Auth) — distincts du référentiel personnel
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete restrict,
  email       text not null,
  full_name   text not null default '',
  is_active   boolean not null default true,
  deactivated_at timestamptz,
  deactivated_by uuid,
  last_seen_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid,
  updated_by  uuid,
  version     integer not null default 1
);
create trigger trg_profiles_touch before insert or update on public.profiles
  for each row execute function app.touch_row();

create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, app as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function app.handle_new_user();

-- ---------------------------------------------------------------------------
-- RBAC configurable : rôles, permissions (module.action), rôles des utilisateurs
-- ---------------------------------------------------------------------------
create table public.roles (
  code  text primary key,
  label text not null,
  description text,
  sort  integer not null default 0
);

create table public.permissions (
  code   text primary key,              -- ex. 'equipment.update'
  module text not null,
  action text not null,
  label  text not null
);

create table public.role_permissions (
  role_code       text not null references public.roles(code) on delete cascade,
  permission_code text not null references public.permissions(code) on delete cascade,
  primary key (role_code, permission_code)
);

create table public.user_roles (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  role_code  text not null references public.roles(code),
  scope_team_id uuid,                    -- restriction optionnelle (FK ajoutée après création de teams)
  granted_by uuid,
  granted_at timestamptz not null default now(),
  unique (user_id, role_code, scope_team_id)
);
create index on public.user_roles(user_id);

-- Rôle(s) et permissions de l'utilisateur courant -----------------------------
create or replace function app.is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active);
$$;

create or replace function app.has_perm(p_perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles pr on pr.id = ur.user_id and pr.is_active
    join public.role_permissions rp on rp.role_code = ur.role_code
    where ur.user_id = auth.uid() and rp.permission_code = p_perm
  );
$$;

create or replace function app.has_role(p_role text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles ur join public.profiles pr on pr.id = ur.user_id and pr.is_active
    where ur.user_id = auth.uid() and ur.role_code = p_role
  );
$$;

-- Exposé à l'API pour l'interface (ne sert jamais de contrôle d'accès côté client)
create or replace function public.my_permissions() returns setof text
language sql stable security definer set search_path = public as $$
  select distinct rp.permission_code
  from public.user_roles ur
  join public.profiles pr on pr.id = ur.user_id and pr.is_active
  join public.role_permissions rp on rp.role_code = ur.role_code
  where ur.user_id = auth.uid();
$$;

create or replace function public.my_roles() returns setof text
language sql stable security definer set search_path = public as $$
  select ur.role_code from public.user_roles ur
  join public.profiles pr on pr.id = ur.user_id and pr.is_active
  where ur.user_id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- Journal d'audit (insertion uniquement par triggers / fonctions)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  at          timestamptz not null default now(),
  actor_id    uuid,
  action      text not null,              -- INSERT / UPDATE / DELETE / ou action métier
  entity      text not null,              -- nom de table ou objet métier
  entity_id   text,
  old_values  jsonb,
  new_values  jsonb,
  comment     text
);
create index on public.audit_logs(entity, entity_id);
create index on public.audit_logs(at desc);

-- Colonnes à ne jamais journaliser
create or replace function app.audit_strip(j jsonb) returns jsonb
language sql immutable as $$
  select coalesce(j, '{}'::jsonb) - 'encrypted_password' - 'password' - 'token' - 'snapshot';
$$;

create or replace function app.audit_row() returns trigger
language plpgsql security definer set search_path = public, app as $$
declare
  v_old jsonb; v_new jsonb; v_id text;
begin
  if tg_op in ('UPDATE','DELETE') then v_old := app.audit_strip(to_jsonb(old)); end if;
  if tg_op in ('INSERT','UPDATE') then v_new := app.audit_strip(to_jsonb(new)); end if;
  v_id := coalesce(v_new->>'id', v_old->>'id');
  if tg_op = 'UPDATE' then
    -- ne garder que les champs modifiés
    select jsonb_object_agg(k, v_old->k), jsonb_object_agg(k, v_new->k)
      into v_old, v_new
    from jsonb_object_keys(v_new) k
    where (v_new->k) is distinct from (v_old->k) and k not in ('updated_at','version','updated_by');
    if v_new is null then return null; end if;
  end if;
  insert into public.audit_logs(actor_id, action, entity, entity_id, old_values, new_values)
  values (auth.uid(), tg_op, tg_table_name, v_id, v_old, v_new);
  return null;
end $$;

create or replace function app.audit_event(p_action text, p_entity text, p_entity_id text, p_new jsonb default null, p_comment text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.audit_logs(actor_id, action, entity, entity_id, new_values, comment)
  values (auth.uid(), p_action, p_entity, p_entity_id, p_new, p_comment);
$$;

create trigger trg_audit_user_roles after insert or update or delete on public.user_roles
  for each row execute function app.audit_row();
create trigger trg_audit_role_permissions after insert or update or delete on public.role_permissions
  for each row execute function app.audit_row();
create trigger trg_audit_profiles after update on public.profiles
  for each row execute function app.audit_row();

-- ---------------------------------------------------------------------------
-- Paramètres applicatifs (seuils, délais, politiques) — modifiables par admin
-- ---------------------------------------------------------------------------
create table public.app_settings (
  key         text primary key,
  value       jsonb not null,
  description text,
  updated_at  timestamptz not null default now(),
  updated_by  uuid
);
create trigger trg_audit_settings after insert or update or delete on public.app_settings
  for each row execute function app.audit_row();

create or replace function app.setting(p_key text, p_default jsonb default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select value from public.app_settings where key = p_key), p_default);
$$;

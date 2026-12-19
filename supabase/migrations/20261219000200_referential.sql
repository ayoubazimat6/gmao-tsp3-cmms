-- =============================================================================
-- GMAO TSP3 — 0200 : référentiels (sites, localisations, équipements, graphe,
--                    équipes, personnel, compétences, habilitations)
-- =============================================================================

create type public.equipment_status as enum ('actif','reserve','indisponible','declasse','archive');
create type public.relation_type as enum (
  'contient','appartient_systeme','localise_dans','mesure','commande','alimente',
  'protege','entraine','associe','depend_de');
create type public.location_level as enum ('site','unite','zone','sous_zone','systeme');

-- Normalisation d'un TAG pour comparaison (le TAG d'origine est toujours conservé)
create or replace function app.norm_tag(t text) returns text
language sql immutable as $$
  select nullif(regexp_replace(upper(trim(coalesce(t, ''))), '[\s\-\._/]+', '_', 'g'), '');
$$;

-- ---------------------------------------------------------------------------
create table public.sites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  archived_at timestamptz, archived_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1
);
create trigger trg_sites_touch before insert or update on public.sites for each row execute function app.touch_row();

-- Hiérarchie de localisation configurable : Site → Unité → Zone → Sous-zone → Système
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id),
  parent_id uuid references public.locations(id),
  level public.location_level not null,
  code text not null,
  name text not null,
  description text,
  source_system text, source_ref text,
  archived_at timestamptz, archived_by uuid, archive_reason text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1,
  check (parent_id is null or parent_id <> id)
);
create unique index locations_unique_code on public.locations(site_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(code));
create index on public.locations(parent_id);
create trigger trg_locations_touch before insert or update on public.locations for each row execute function app.touch_row();

-- Interdiction des cycles parent/enfant ------------------------------------------
create or replace function app.check_location_cycle() returns trigger
language plpgsql as $$
begin
  if new.parent_id is null then return new; end if;
  if exists (
    with recursive up(id, parent_id, depth) as (
      select l.id, l.parent_id, 1 from public.locations l where l.id = new.parent_id
      union all
      select l.id, l.parent_id, up.depth + 1 from public.locations l join up on l.id = up.parent_id where up.depth < 50
    ) select 1 from up where up.id = new.id
  ) then
    raise exception 'Hiérarchie circulaire interdite pour la localisation %', new.code using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger trg_locations_cycle before insert or update of parent_id on public.locations
  for each row execute function app.check_location_cycle();

-- ---------------------------------------------------------------------------
-- Équipements : UUID = clé technique ; TAG = identifiant métier
-- ---------------------------------------------------------------------------
create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id),
  location_id uuid references public.locations(id),
  parent_id uuid references public.equipment(id),
  tag text not null,                              -- TAG normalisé d'affichage
  tag_original text,                              -- TAG tel qu'il figure dans la source
  tag_norm text generated always as (app.norm_tag(tag)) stored,
  name_fr text,
  name_en text,
  equipment_class text check (equipment_class in ('equipement','instrument','composant','systeme','infrastructure','document')),
  family_code text,                               -- ex. BC, PM, FT (nomenclature ISA / site)
  family_label text,
  manufacturer text,
  model text,
  serial_number text,
  location_desc text,
  criticality text check (criticality in ('A','B','C')),
  criticality_source text,                        -- 'valide' | 'importe' | 'deduit_a_valider'
  status public.equipment_status not null default 'actif',
  commissioning_date date,
  specialty text,
  power_kw numeric,
  voltage text,
  electrical_room text,
  mcc text,
  tech_data jsonb not null default '{}'::jsonb,   -- paramètres flexibles (données de plaque, etc.)
  data_quality jsonb not null default '{}'::jsonb,-- champs à valider / provenance
  source_system text, source_ref text, imported_at timestamptz,
  archived_at timestamptz, archived_by uuid, archive_reason text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1,
  check (parent_id is null or parent_id <> id)
);
-- Unicité du TAG parmi les équipements non archivés d'un site (les doublons
-- historiques restent possibles après archivage et sont traités à l'import).
create unique index equipment_tag_active_unique on public.equipment(site_id, tag_norm) where status <> 'archive';
create index on public.equipment(tag_norm);
create index on public.equipment(location_id);
create index on public.equipment(parent_id);
create index on public.equipment(status);
create index equipment_search_trgm on public.equipment using gin ((coalesce(tag,'') || ' ' || coalesce(name_fr,'') || ' ' || coalesce(name_en,'')) gin_trgm_ops);
create unique index equipment_source_unique on public.equipment(source_system, source_ref) where source_ref is not null;
create trigger trg_equipment_touch before insert or update on public.equipment for each row execute function app.touch_row();
create trigger trg_audit_equipment after insert or update or delete on public.equipment for each row execute function app.audit_row();

create or replace function app.check_equipment_cycle() returns trigger
language plpgsql as $$
begin
  if new.parent_id is null then return new; end if;
  if exists (
    with recursive up(id, parent_id, depth) as (
      select e.id, e.parent_id, 1 from public.equipment e where e.id = new.parent_id
      union all
      select e.id, e.parent_id, up.depth + 1 from public.equipment e join up on e.id = up.parent_id where up.depth < 50
    ) select 1 from up where up.id = new.id
  ) then
    raise exception 'Hiérarchie circulaire interdite pour l''équipement %', new.tag using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger trg_equipment_cycle before insert or update of parent_id on public.equipment
  for each row execute function app.check_equipment_cycle();

create table public.equipment_aliases (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id),
  alias text not null,
  alias_norm text generated always as (app.norm_tag(alias)) stored,
  source text,
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  unique (equipment_id, alias_norm)
);
create index on public.equipment_aliases(alias_norm);

-- Graphe : uniquement des relations fiables ou validées (source + validateur tracés)
create table public.equipment_relations (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.equipment(id),
  to_id uuid not null references public.equipment(id),
  relation public.relation_type not null,
  source text not null,                         -- 'import:<fichier>' | 'saisie'
  validated_by uuid, validated_at timestamptz,
  note text,
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  archived_at timestamptz,
  check (from_id <> to_id),
  unique (from_id, to_id, relation)
);
create index on public.equipment_relations(to_id);
create trigger trg_audit_eq_rel after insert or update or delete on public.equipment_relations for each row execute function app.audit_row();

-- ---------------------------------------------------------------------------
-- Équipes, personnel (distinct des comptes), compétences, habilitations
-- ---------------------------------------------------------------------------
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  kind text not null default 'normal' check (kind in ('normal','shift','supervision','contractor','other')),
  archived_at timestamptz, archived_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1
);
create trigger trg_teams_touch before insert or update on public.teams for each row execute function app.touch_row();
create trigger trg_audit_teams after insert or update or delete on public.teams for each row execute function app.audit_row();
alter table public.user_roles add constraint user_roles_scope_team_fk foreign key (scope_team_id) references public.teams(id);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  internal_id text,
  team_id uuid references public.teams(id),
  specialty text,
  shift_group text not null default 'Normal',     -- Normal | A | B | C | D (rotation)
  is_executor boolean not null default true,       -- exécutant de travaux
  is_validator boolean not null default false,     -- validateur (≠ exécutant par défaut)
  daily_capacity_h numeric not null default 8,
  phone text, email text,
  profile_id uuid unique references public.profiles(id),
  status text not null default 'actif' check (status in ('actif','inactif')),
  source_system text, source_ref text,
  archived_at timestamptz, archived_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1
);
create unique index staff_source_unique on public.staff(source_system, source_ref) where source_ref is not null;
create trigger trg_staff_touch before insert or update on public.staff for each row execute function app.touch_row();
create trigger trg_audit_staff after insert or update or delete on public.staff for each row execute function app.audit_row();

create table public.staff_team_history (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff(id),
  team_id uuid references public.teams(id),
  shift_group text,
  changed_at timestamptz not null default now(),
  changed_by uuid default auth.uid()
);
create or replace function app.staff_team_hist() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.team_id is distinct from old.team_id or new.shift_group is distinct from old.shift_group then
    insert into public.staff_team_history(staff_id, team_id, shift_group) values (new.id, new.team_id, new.shift_group);
  end if;
  return null;
end $$;
create trigger trg_staff_team_hist after insert or update on public.staff for each row execute function app.staff_team_hist();

create table public.staff_unavailability (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff(id),
  starts_on date not null, ends_on date not null,
  reason text,
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  check (ends_on >= starts_on)
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  requires_certification boolean not null default false
);
create table public.staff_skills (
  staff_id uuid not null references public.staff(id),
  skill_id uuid not null references public.skills(id),
  primary key (staff_id, skill_id)
);
-- Une habilitation n'est jamais déduite : saisie avec sa source et son vérificateur.
create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff(id),
  skill_id uuid references public.skills(id),
  name text not null,
  issued_on date, expires_on date,
  reference text,
  verified_by uuid, verified_at timestamptz,
  source text,
  created_at timestamptz not null default now(), created_by uuid default auth.uid()
);
create trigger trg_audit_cert after insert or update or delete on public.certifications for each row execute function app.audit_row();

-- Lien compte ↔ personnel courant
create or replace function app.my_staff_id() returns uuid
language sql stable security definer set search_path = public as $$
  select s.id from public.staff s where s.profile_id = auth.uid() and s.archived_at is null limit 1;
$$;

-- =============================================================================
-- GMAO TSP3 — 0600 : routines récurrentes (blocs v7), PM, calibration, arrêts,
--                    imports, pièces jointes, archivage des équipements
-- =============================================================================

-- Historique de maintenance hérité (rapports journaliers v7) — lecture seule
create table public.maintenance_history (
  id uuid primary key default gen_random_uuid(),
  performed_on date,
  shift text,
  report_ref text,
  equipment_id uuid references public.equipment(id),
  equipment_text text,                 -- texte d'origine (TAG libre)
  work_type text,
  description text,
  status text,
  followup text,
  prepared_by text,
  supervisor text,
  source_system text not null, source_ref text not null,
  imported_at timestamptz not null default now(),
  unique (source_system, source_ref)
);
create index on public.maintenance_history(equipment_id);

-- Blocs récurrents du plan weekly v7 (rotation de zone / tâche récurrente)
create table public.routine_blocks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  kind text not null default 'zone' check (kind in ('zone','recurrent','pm','corrective')),
  day_index smallint not null check (day_index between 0 and 6),
  slot public.slot_code not null default 'NORMAL',
  location_id uuid references public.locations(id),
  sub_location_ids uuid[] not null default '{}',     -- sous-zones cochées (référence de périmètre)
  zones_only boolean not null default true,          -- mode strict v7.3
  tag_pattern text,                                  -- filtre TAG regex hérité (ignoré si zones_only)
  explicit_tags text[] not null default '{}',
  operations text[] not null default '{}',            -- « scopes » v7, une opération par ligne
  planned_hours numeric,
  specialty text,
  team_id uuid references public.teams(id),
  default_staff_ids uuid[] not null default '{}',
  validator_staff_id uuid references public.staff(id),
  loto_required boolean not null default false,
  periodicity text,
  week_of date,                                      -- null = revient chaque semaine
  active boolean not null default true,
  notes text,
  source_system text, source_ref text,
  archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1
);
create unique index routine_blocks_source_unique on public.routine_blocks(source_system, source_ref) where source_ref is not null;
create trigger trg_rb_touch before insert or update on public.routine_blocks for each row execute function app.touch_row();
create trigger trg_audit_rb after insert or update or delete on public.routine_blocks for each row execute function app.audit_row();
alter table public.work_orders add constraint wo_routine_fk foreign key (routine_block_id) references public.routine_blocks(id);

-- Équipements couverts par un bloc : TAG explicites ∪ sous-zones ∪ (regex si non strict)
create or replace function public.routine_block_equipment(p_block uuid) returns setof public.equipment
language sql stable security invoker set search_path = public, app as $$
  with b as (select * from public.routine_blocks where id = p_block)
  select e.* from public.equipment e, b
  where e.status not in ('archive','declasse') and (
        e.tag_norm = any(select app.norm_tag(t) from unnest(b.explicit_tags) t)
     or e.location_id = any(b.sub_location_ids)
     or (not b.zones_only and b.tag_pattern is not null and e.tag ~* b.tag_pattern));
$$;

-- ---------------------------------------------------------------------------
-- Maintenance préventive
-- ---------------------------------------------------------------------------
create table public.pm_plans (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  equipment_id uuid references public.equipment(id),
  location_id uuid references public.locations(id),
  equipment_family text,
  template_id uuid references public.task_templates(id),
  periodicity_type text not null check (periodicity_type in ('jours','compteur_heures','conditionnelle')),
  interval_days integer check (interval_days is null or interval_days > 0),
  hour_interval integer,
  specialty text,
  estimated_duration_h numeric,
  loto_required boolean not null default false,
  last_done_on date,
  next_due_on date,
  active boolean not null default true,
  content_status text not null default 'a_valider' check (content_status in ('approuve','a_valider')),
  source_system text, source_ref text,
  archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1
);
create unique index pm_plans_source_unique on public.pm_plans(source_system, source_ref) where source_ref is not null;
create trigger trg_pm_touch before insert or update on public.pm_plans for each row execute function app.touch_row();
create trigger trg_audit_pm after insert or update or delete on public.pm_plans for each row execute function app.audit_row();
alter table public.work_orders add constraint wo_pm_fk foreign key (pm_plan_id) references public.pm_plans(id);

-- Opérations propres au plan PM (gamme) lorsqu'aucun modèle n'est associé
create table public.pm_tasks (
  id uuid primary key default gen_random_uuid(),
  pm_plan_id uuid not null references public.pm_plans(id) on delete cascade,
  seq integer not null,
  description text not null,
  expected_result text,
  unique (pm_plan_id, seq)
);

-- Échéances générées (une ligne par occurrence, liée à l'OT créé)
create table public.pm_schedules (
  id uuid primary key default gen_random_uuid(),
  pm_plan_id uuid not null references public.pm_plans(id),
  due_on date not null,
  work_order_id uuid references public.work_orders(id),
  status text not null default 'a_generer' check (status in ('a_generer','genere','realise','annule')),
  created_at timestamptz not null default now(),
  unique (pm_plan_id, due_on)
);

create or replace function app.pm_close_hook() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'cloture' and old.status <> 'cloture' and new.pm_plan_id is not null then
    update public.pm_plans set last_done_on = current_date,
      next_due_on = case when periodicity_type = 'jours' then current_date + interval_days else next_due_on end
    where id = new.pm_plan_id;
    update public.pm_schedules set status = 'realise' where work_order_id = new.id;
  end if;
  return null;
end $$;
create trigger trg_wo_pm_close after update of status on public.work_orders for each row execute function app.pm_close_hook();

-- ---------------------------------------------------------------------------
-- Calibration (champs renseignés depuis les documents approuvés, jamais inventés)
-- ---------------------------------------------------------------------------
create table public.calibration_records (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid references public.equipment(id),
  instrument_tag text not null,
  measured_quantity text,
  range_text text,
  unit text,
  tolerance_documented text,
  tolerance_source text,
  standard_used text,
  performed_on date,
  performed_by text,
  values_before jsonb,
  values_after jsonb,
  max_error numeric,
  result text check (result in ('conforme','non_conforme','a_valider')),
  certificate_attachment_id uuid,
  periodicity_months integer,
  next_due_on date,
  work_order_id uuid references public.work_orders(id),
  source_system text, source_ref text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1
);
create unique index calibration_source_unique on public.calibration_records(source_system, source_ref) where source_ref is not null;
create trigger trg_cal_touch before insert or update on public.calibration_records for each row execute function app.touch_row();
create trigger trg_audit_cal after insert or update or delete on public.calibration_records for each row execute function app.audit_row();

-- ---------------------------------------------------------------------------
-- Arrêts / campagnes
-- ---------------------------------------------------------------------------
create table public.shutdown_campaigns (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  title text not null,
  prep_start date, prep_end date,
  exec_start date, exec_end date,
  status text not null default 'preparation' check (status in ('preparation','planifie','en_cours','termine','cloture','annule')),
  notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1
);
create trigger trg_sc_touch before insert or update on public.shutdown_campaigns for each row execute function app.touch_row();
create trigger trg_audit_sc after insert or update or delete on public.shutdown_campaigns for each row execute function app.audit_row();
alter table public.work_orders add constraint wo_shutdown_fk foreign key (shutdown_campaign_id) references public.shutdown_campaigns(id);

create table public.shutdown_work_items (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.shutdown_campaigns(id),
  work_order_id uuid references public.work_orders(id),
  title text not null,
  item_type text,
  specialty text, specialty_status text default 'a_valider',
  loto_required boolean, loto_status_note text default 'a_valider',
  priority text,
  estimated_duration_h numeric,
  people integer,
  progress_pct numeric check (progress_pct between 0 and 100),
  status text,
  prerequisites text,
  source_system text, source_ref text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Imports (journal, lignes, anomalies) — l'import est idempotent par (source, réf)
-- ---------------------------------------------------------------------------
create table public.imports (
  id uuid primary key default gen_random_uuid(),
  kind text not null,                         -- 'gmao_v7_json' | 'excel_equipment' | ...
  file_name text not null,
  file_sha256 text not null,
  dry_run boolean not null default true,
  status text not null default 'analyse' check (status in ('analyse','previsualise','importe','echec','annule')),
  summary jsonb,
  started_by uuid default auth.uid(), started_at timestamptz not null default now(), finished_at timestamptz
);
create table public.import_rows (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null references public.imports(id) on delete cascade,
  sheet text, row_number integer,
  source_ref text,
  decision text check (decision in ('creer','mettre_a_jour','fusionner','ignorer','anomalie')),
  target_table text, target_id uuid,
  data jsonb
);
create table public.import_issues (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null references public.imports(id) on delete cascade,
  severity text not null check (severity in ('erreur','avertissement','info')),
  code text not null,
  message text not null,
  sheet text, row_number integer, source_ref text,
  resolved boolean not null default false
);

-- ---------------------------------------------------------------------------
-- Pièces jointes (Supabase Storage, bucket privé « attachments »)
-- ---------------------------------------------------------------------------
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  bucket text not null default 'attachments',
  path text not null unique,
  entity text not null check (entity in ('equipment','work_orders','work_requests','calibration_records','inventory_items','shutdown_campaigns')),
  entity_id uuid not null,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 15728640),
  uploaded_by uuid default auth.uid(), uploaded_at timestamptz not null default now(),
  archived_at timestamptz
);
create index on public.attachments(entity, entity_id);
create trigger trg_audit_att after insert or update or delete on public.attachments for each row execute function app.audit_row();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 15728640,
        array['image/jpeg','image/png','image/webp','application/pdf','text/csv',
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Équipements : dépendances, archivage, suppression physique contrôlée, doublons
-- ---------------------------------------------------------------------------
create or replace function public.equipment_dependencies(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'children', (select count(*) from public.equipment where parent_id = p_id),
    'relations', (select count(*) from public.equipment_relations where from_id = p_id or to_id = p_id),
    'aliases', (select count(*) from public.equipment_aliases where equipment_id = p_id),
    'work_requests', (select count(*) from public.work_requests where equipment_id = p_id),
    'work_orders', (select count(*) from public.work_order_equipment where equipment_id = p_id),
    'open_work_orders', (select count(*) from public.work_order_equipment we join public.work_orders w on w.id = we.work_order_id
                         where we.equipment_id = p_id and w.status not in ('cloture','annule','refuse')),
    'operations', (select count(*) from public.work_order_operations where equipment_id = p_id),
    'pm_plans', (select count(*) from public.pm_plans where equipment_id = p_id),
    'calibrations', (select count(*) from public.calibration_records where equipment_id = p_id),
    'parts', (select count(*) from public.inventory_item_equipment where equipment_id = p_id),
    'templates', (select count(*) from public.task_templates where equipment_id = p_id),
    'attachments', (select count(*) from public.attachments where entity = 'equipment' and entity_id = p_id),
    'legacy_history', (select count(*) from public.maintenance_history where equipment_id = p_id)
  );
$$;

create or replace function public.archive_equipment(p_id uuid, p_status public.equipment_status, p_reason text)
returns void language plpgsql security definer set search_path = public, app as $$
begin
  if not app.has_perm('equipment.archive') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  if p_status not in ('archive','declasse','indisponible','reserve','actif') then raise exception 'Statut invalide'; end if;
  if p_status in ('archive','declasse') and coalesce(trim(p_reason),'') = '' then raise exception 'Motif obligatoire'; end if;
  update public.equipment set status = p_status,
    archived_at = case when p_status = 'archive' then now() when p_status = 'actif' then null else archived_at end,
    archived_by = case when p_status = 'archive' then auth.uid() when p_status = 'actif' then null else archived_by end,
    archive_reason = case when p_status in ('archive','declasse') then p_reason else archive_reason end
  where id = p_id;
  if not found then raise exception 'Équipement introuvable'; end if;
  perform app.audit_event('equipment_status', 'equipment', p_id::text, jsonb_build_object('status', p_status), p_reason);
end $$;

create or replace function public.delete_equipment_physically(p_id uuid, p_confirm_tag text, p_backup_ref text)
returns void language plpgsql security definer set search_path = public, app as $$
declare d jsonb; e public.equipment; k text; v_total int := 0;
begin
  if not app.has_perm('equipment.delete') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  select * into e from public.equipment where id = p_id;
  if not found then raise exception 'Équipement introuvable'; end if;
  if p_confirm_tag is distinct from e.tag then raise exception 'Confirmation incorrecte : saisir le TAG exact'; end if;
  if coalesce(trim(p_backup_ref),'') = '' then raise exception 'Référence de sauvegarde préalable obligatoire'; end if;
  d := public.equipment_dependencies(p_id);
  for k in select jsonb_object_keys(d) loop v_total := v_total + (d->>k)::int; end loop;
  if v_total > 0 then
    raise exception 'Suppression physique bloquée : l''équipement possède des dépendances ou un historique (%). Utiliser l''archivage.', d;
  end if;
  perform app.audit_event('equipment_physical_delete', 'equipment', p_id::text, to_jsonb(e), 'Sauvegarde : ' || p_backup_ref);
  delete from public.equipment where id = p_id;
end $$;

create or replace function public.find_equipment_duplicates(p_tag text, p_name text default null, p_exclude uuid default null)
returns table(id uuid, tag text, name text, status public.equipment_status, match text, similarity real)
language sql stable security invoker set search_path = public, app as $$
  select e.id, e.tag, coalesce(e.name_fr, e.name_en), e.status,
    case when e.tag_norm = app.norm_tag(p_tag) then 'tag_identique'
         when exists (select 1 from public.equipment_aliases a where a.equipment_id = e.id and a.alias_norm = app.norm_tag(p_tag)) then 'alias_identique'
         else 'ressemblance' end,
    greatest(similarity(e.tag_norm, coalesce(app.norm_tag(p_tag), '')),
             case when p_name is null then 0 else similarity(coalesce(e.name_fr,'') || ' ' || coalesce(e.name_en,''), p_name) end)
  from public.equipment e
  where (p_exclude is null or e.id <> p_exclude) and (
        e.tag_norm = app.norm_tag(p_tag)
     or exists (select 1 from public.equipment_aliases a where a.equipment_id = e.id and a.alias_norm = app.norm_tag(p_tag))
     or similarity(e.tag_norm, coalesce(app.norm_tag(p_tag), '')) > 0.6
     or (p_name is not null and length(p_name) > 5 and similarity(coalesce(e.name_fr,'') || ' ' || coalesce(e.name_en,''), p_name) > 0.55))
  order by 6 desc limit 20;
$$;


-- =============================================================================
-- GMAO TSP3 — 0300 : DI, OT, opérations, modèles de tâches, comptes rendus
-- =============================================================================

create type public.wo_type as enum ('preventif','correctif','inspection','calibration','installation','essai','amelioration','arret','autre');
create type public.wo_priority as enum ('P1','P2','P3','P4');   -- P1 = urgent
create type public.wo_status as enum (
  'brouillon','a_completer','pret_a_valider','valide','a_diffuser','diffuse','pris_en_charge',
  'en_cours','en_pause','termine_technique','a_verifier','cloture',
  'bloque','reporte','annule','refuse','attente_pdr','attente_consignation');
create type public.loto_status as enum ('non_requis','a_preparer','prepare','valide','refuse');
create type public.di_status as enum ('nouvelle','en_analyse','acceptee','rejetee','transformee','cloturee');
create type public.ack_status as enum ('non_consulte','consulte','accepte','clarification','bloque','indisponible');
create type public.report_result as enum ('realise','partiel','non_realise');

-- Numérotation lisible (DI-2026-00001, OT-2026-00001)
create sequence public.di_seq;
create sequence public.wo_seq;
create or replace function app.next_number(p_prefix text, p_seq regclass) returns text
language sql volatile as $$
  select p_prefix || '-' || to_char(now(), 'YYYY') || '-' || lpad(nextval(p_seq)::text, 5, '0');
$$;

-- ---------------------------------------------------------------------------
-- Modèles de tâches (bibliothèque) — copiés dans l'OT, jamais référencés en direct
-- ---------------------------------------------------------------------------
create table public.task_templates (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  title text not null,
  wo_type public.wo_type not null default 'preventif',
  specialty text,
  equipment_family text,
  equipment_id uuid references public.equipment(id),
  location_id uuid references public.locations(id),
  frequency text,
  criticality text,
  campaign_kind text,
  description text,
  acceptance_criteria text,
  estimated_duration_h numeric,
  required_people integer,
  tools text,
  prerequisites text,
  loto_required boolean not null default false,
  content_status text not null default 'a_valider' check (content_status in ('approuve','a_valider')),
  approved_by uuid, approved_at timestamptz,
  source_system text, source_ref text,
  archived_at timestamptz, archived_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1
);
create unique index task_templates_source_unique on public.task_templates(source_system, source_ref) where source_ref is not null;
create trigger trg_tt_touch before insert or update on public.task_templates for each row execute function app.touch_row();
create trigger trg_audit_tt after insert or update or delete on public.task_templates for each row execute function app.audit_row();

create table public.task_template_operations (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.task_templates(id) on delete cascade,
  seq integer not null,
  description text not null,
  expected_result text,
  unique (template_id, seq)
);

-- ---------------------------------------------------------------------------
-- Demandes d'intervention (DI)
-- ---------------------------------------------------------------------------
create table public.work_requests (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default app.next_number('DI', 'public.di_seq'),
  title text not null,
  description text,
  equipment_id uuid references public.equipment(id),
  location_id uuid references public.locations(id),
  priority public.wo_priority not null default 'P3',
  status public.di_status not null default 'nouvelle',
  requested_by uuid default auth.uid(),
  reject_reason text,
  work_order_id uuid,
  source_system text, source_ref text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1
);
create trigger trg_wr_touch before insert or update on public.work_requests for each row execute function app.touch_row();
create trigger trg_audit_wr after insert or update or delete on public.work_requests for each row execute function app.audit_row();

-- ---------------------------------------------------------------------------
-- Ordres de travail (OT)
-- ---------------------------------------------------------------------------
create table public.work_orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default app.next_number('OT', 'public.wo_seq'),
  title text not null,
  wo_type public.wo_type not null,
  description text,
  objective text,
  acceptance_criteria text,
  specialty text,
  priority public.wo_priority not null default 'P3',
  estimated_duration_h numeric check (estimated_duration_h is null or estimated_duration_h > 0),
  estimated_manhours numeric check (estimated_manhours is null or estimated_manhours >= 0),
  required_people integer check (required_people is null or required_people > 0),
  tools text,
  documents text,
  prerequisites text,
  site_conditions text,                  -- conditions de mise à disposition
  loto_required boolean not null default false,
  loto_status public.loto_status not null default 'non_requis',
  loto_reference text,                   -- référence de la procédure fournie par le personnel compétent
  loto_validated_by uuid, loto_validated_at timestamptz,
  permit_required boolean not null default false,
  permit_reference text,
  permit_validated_by uuid, permit_validated_at timestamptz,
  scope_justification text,              -- périmètre si aucun équipement n'est applicable
  desired_start date, desired_end date,
  due_at timestamptz,
  status public.wo_status not null default 'brouillon',
  team_id uuid references public.teams(id),
  requested_by uuid, prepared_by uuid, validated_by uuid, validated_at timestamptz,
  closed_by uuid, closed_at timestamptz,
  template_id uuid references public.task_templates(id),
  template_version integer,
  work_request_id uuid references public.work_requests(id),
  pm_plan_id uuid,
  shutdown_campaign_id uuid,
  routine_block_id uuid,
  source_system text, source_ref text,
  archived_at timestamptz, archived_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1
);
create index on public.work_orders(status);
create index on public.work_orders(desired_start);
create index on public.work_orders(team_id);
create unique index work_orders_source_unique on public.work_orders(source_system, source_ref) where source_ref is not null;
create trigger trg_wo_touch before insert or update on public.work_orders for each row execute function app.touch_row();
create trigger trg_audit_wo after insert or update or delete on public.work_orders for each row execute function app.audit_row();
alter table public.work_requests add constraint work_requests_wo_fk foreign key (work_order_id) references public.work_orders(id);

-- Le statut ne change que via app.wo_set_status (transitions contrôlées et historisées)
create or replace function app.guard_wo_status() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status and coalesce(current_setting('app.wo_transition', true), '') <> 'on' then
    raise exception 'Le statut d''un OT ne peut être modifié que par une transition contrôlée' using errcode = 'insufficient_privilege';
  end if;
  if new.loto_status is distinct from old.loto_status and new.loto_status = 'valide'
     and coalesce(current_setting('app.loto_validation', true), '') <> 'on' then
    raise exception 'La validation LOTO passe par la fonction validate_loto' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
create trigger trg_wo_guard before update on public.work_orders for each row execute function app.guard_wo_status();

create or replace function app.guard_wo_insert() returns trigger language plpgsql as $$
begin
  if new.loto_status = 'valide' and coalesce(current_setting('app.loto_validation', true), '') <> 'on' then
    raise exception 'Un OT ne peut pas être créé avec un LOTO déjà validé' using errcode = 'insufficient_privilege';
  end if;
  if new.status not in ('brouillon','a_completer') and coalesce(current_setting('app.wo_transition', true), '') <> 'on' then
    new.status := 'brouillon';
  end if;
  return new;
end $$;
create trigger trg_wo_guard_ins before insert on public.work_orders for each row execute function app.guard_wo_insert();

create table public.work_order_operations (
  id uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references public.work_orders(id) on delete cascade,
  seq integer not null,
  description text not null,
  expected_result text,
  equipment_id uuid references public.equipment(id),
  done boolean not null default false,
  done_by uuid, done_at timestamptz,
  created_at timestamptz not null default now(),
  unique (work_order_id, seq)
);
create trigger trg_audit_woop after insert or update or delete on public.work_order_operations for each row execute function app.audit_row();

create table public.work_order_equipment (
  work_order_id uuid not null references public.work_orders(id) on delete cascade,
  equipment_id uuid not null references public.equipment(id),
  is_primary boolean not null default false,
  primary key (work_order_id, equipment_id)
);
create index on public.work_order_equipment(equipment_id);

-- Interdit de lier un équipement archivé/déclassé à un OT ouvert, sauf permission explicite
create or replace function app.guard_wo_equipment() returns trigger language plpgsql security definer set search_path = public, app as $$
declare v_status public.equipment_status;
begin
  select status into v_status from public.equipment where id = new.equipment_id;
  if v_status in ('archive','declasse') and not app.has_perm('equipment.assign_archived')
     and coalesce(current_setting('app.importing', true), '') <> 'on' then
    raise exception 'Équipement archivé ou déclassé : affectation à un nouveau travail interdite' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger trg_woeq_guard before insert on public.work_order_equipment for each row execute function app.guard_wo_equipment();

create table public.work_order_required_skills (
  work_order_id uuid not null references public.work_orders(id) on delete cascade,
  skill_id uuid not null references public.skills(id),
  primary key (work_order_id, skill_id)
);

-- Affectation (personne ou équipe) + accusé de réception
create table public.work_order_assignments (
  id uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references public.work_orders(id) on delete cascade,
  plan_item_id uuid,                     -- FK ajoutée dans 0400
  staff_id uuid references public.staff(id),
  team_id uuid references public.teams(id),
  role text not null default 'executant' check (role in ('executant','chef','renfort')),
  ack_status public.ack_status not null default 'non_consulte',
  viewed_at timestamptz, acked_at timestamptz, ack_comment text,
  assigned_by uuid default auth.uid(), assigned_at timestamptz not null default now(),
  check (staff_id is not null or team_id is not null)
);
create index on public.work_order_assignments(staff_id);
create index on public.work_order_assignments(work_order_id);
create trigger trg_audit_woa after insert or update or delete on public.work_order_assignments for each row execute function app.audit_row();

-- Historique métier de l'OT (transitions, pauses, blocages, clarifications, commentaires)
create table public.work_order_events (
  id uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references public.work_orders(id) on delete cascade,
  event_type text not null,              -- status_change | comment | clarification | clarification_answer | ack | part_request | measurement
  from_status public.wo_status, to_status public.wo_status,
  comment text,
  payload jsonb,
  resolved_at timestamptz, resolved_by uuid,
  actor_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.work_order_events(work_order_id, created_at);

create table public.work_order_reports (
  id uuid primary key default gen_random_uuid(),
  work_order_id uuid not null unique references public.work_orders(id) on delete cascade,
  result public.report_result not null,
  operations_done text,
  observations text,
  diagnosis text,
  measurements jsonb not null default '[]'::jsonb,  -- [{label, unit, before, after}] saisis sur le terrain
  actual_duration_h numeric check (actual_duration_h is null or actual_duration_h >= 0),
  participants text,
  anomaly_found text,
  recommendation text,
  not_done_reason text,
  submitted_by uuid default auth.uid(), submitted_at timestamptz not null default now(),
  verified_by uuid, verified_at timestamptz, verification_comment text,
  check (result = 'realise' or coalesce(trim(not_done_reason), '') <> '')
);
create trigger trg_audit_wor after insert or update or delete on public.work_order_reports for each row execute function app.audit_row();

-- ---------------------------------------------------------------------------
-- Contrôle de préparation (anti-travaux vagues) — source de vérité serveur.
-- Le score n'est qu'une aide : les blocages sont des règles, pas un seuil de score.
-- ---------------------------------------------------------------------------
create or replace function app.is_vague_text(t text) returns boolean
language plpgsql immutable as $$
declare
  s text := lower(trim(coalesce(t, '')));
  words text[];
  generic text[] := array['verifier','vérifier','maintenance','controler','contrôler','controle','contrôle','reparer','réparer',
    'inspection','inspecter','intervention','entretien','nettoyage','netoyage','check','travaux','divers','voir','révision','revision','depannage','dépannage','general','générale','generale','equipement','équipement','le','la','les','de','du','des','l','d','et','a','à','sur'];
  meaningful int := 0;
  w text;
begin
  if s = '' then return true; end if;
  words := regexp_split_to_array(regexp_replace(s, '[^[:alnum:]_éèêàâîôûç]+', ' ', 'g'), '\s+');
  foreach w in array words loop
    if w <> '' and not (w = any(generic)) and length(w) > 1 then meaningful := meaningful + 1; end if;
  end loop;
  return meaningful < 2 or array_length(words, 1) < 3;
end $$;

create or replace function public.wo_readiness(p_wo uuid) returns jsonb
language plpgsql stable security definer set search_path = public, app as $$
declare
  w public.work_orders;
  n_ops int; n_vague_ops int; n_eq int; n_eq_arch int; n_assign int; n_parts_short int;
  blocking jsonb := '[]'::jsonb; warnings jsonb := '[]'::jsonb; infos jsonb := '[]'::jsonb;
  cats jsonb := '{}'::jsonb;
  score int := 0;
  eq_required boolean;
begin
  if auth.uid() is not null and not app.can_read_wo(p_wo) then
    raise exception 'Permission refusée' using errcode = 'insufficient_privilege';
  end if;
  select * into w from public.work_orders where id = p_wo;
  if not found then raise exception 'OT introuvable'; end if;

  select count(*), count(*) filter (where app.is_vague_text(description)) into n_ops, n_vague_ops
    from public.work_order_operations where work_order_id = p_wo;
  select count(*), count(*) filter (where e.status in ('archive','declasse')) into n_eq, n_eq_arch
    from public.work_order_equipment we join public.equipment e on e.id = we.equipment_id where we.work_order_id = p_wo;
  select count(*) into n_assign from public.work_order_assignments where work_order_id = p_wo;
  select count(*) into n_parts_short from public.work_order_parts wp
    left join public.v_stock_available sa on sa.item_id = wp.item_id
    where wp.work_order_id = p_wo and coalesce(sa.available, 0) < wp.quantity;

  eq_required := w.wo_type not in ('amelioration','autre');

  -- 1. Identité du travail
  if app.is_vague_text(w.title) then
    blocking := blocking || jsonb_build_object('cat','identite','code','title_vague','msg','Titre trop vague : [verbe d''action] + [élément précis] + [TAG/localisation] + [résultat attendu]');
  else score := score + 15; cats := cats || '{"identite":true}'; end if;
  -- 2. Équipement et localisation
  if n_eq = 0 and eq_required then
    blocking := blocking || jsonb_build_object('cat','equipement','code','no_equipment','msg','Aucun équipement relié (obligatoire pour ce type de travail)');
  elsif n_eq = 0 and coalesce(trim(w.scope_justification),'') = '' then
    blocking := blocking || jsonb_build_object('cat','equipement','code','no_scope','msg','Ni équipement ni périmètre justifié');
  else score := score + 15; cats := cats || '{"equipement":true}'; end if;
  if n_eq_arch > 0 then
    warnings := warnings || jsonb_build_object('cat','equipement','code','archived_equipment','msg', n_eq_arch || ' équipement(s) archivé(s) ou déclassé(s) relié(s)');
  end if;
  -- 3. Description et opérations
  if n_ops = 0 then
    blocking := blocking || jsonb_build_object('cat','operations','code','no_operations','msg','Aucune opération détaillée (une action par ligne)');
  elsif n_vague_ops > 0 then
    blocking := blocking || jsonb_build_object('cat','operations','code','vague_operations','msg', n_vague_ops || ' opération(s) trop vague(s) : préciser quoi, où et quelle action');
  else score := score + 20; cats := cats || '{"operations":true}'; end if;
  -- 4. Critère d'acceptation
  if coalesce(trim(w.acceptance_criteria),'') = '' then
    blocking := blocking || jsonb_build_object('cat','acceptation','code','no_acceptance','msg','Critère d''acceptation / résultat attendu manquant');
  else score := score + 10; cats := cats || '{"acceptation":true}'; end if;
  -- 5. Durée et ressources
  if w.estimated_duration_h is null then
    blocking := blocking || jsonb_build_object('cat','ressources','code','no_duration','msg','Durée estimée manquante');
  else score := score + 10; cats := cats || '{"ressources":true}'; end if;
  if coalesce(trim(w.specialty),'') = '' then
    blocking := blocking || jsonb_build_object('cat','ressources','code','no_specialty','msg','Spécialité manquante');
  end if;
  if w.required_people is null then
    warnings := warnings || jsonb_build_object('cat','ressources','code','no_people','msg','Nombre d''exécutants non précisé');
  end if;
  -- 6. Pièces et outils
  if n_parts_short > 0 then
    warnings := warnings || jsonb_build_object('cat','pieces','code','parts_short','msg', n_parts_short || ' pièce(s) en quantité insuffisante en stock');
  else score := score + 5; cats := cats || '{"pieces":true}'; end if;
  if coalesce(trim(w.tools),'') = '' then
    infos := infos || jsonb_build_object('cat','pieces','code','no_tools','msg','Outillage non précisé');
  end if;
  -- 7. Prérequis
  if coalesce(trim(w.prerequisites),'') = '' then
    warnings := warnings || jsonb_build_object('cat','prerequis','code','no_prereq','msg','Prérequis / conditions non renseignés (indiquer « aucun » si c''est le cas)');
  else score := score + 5; cats := cats || '{"prerequis":true}'; end if;
  -- 8. LOTO / autorisations (jamais validé automatiquement)
  if w.loto_required and w.loto_status <> 'valide' then
    if (app.setting('policy.loto_blocks_publish', 'true'::jsonb))::boolean then
      blocking := blocking || jsonb_build_object('cat','loto','code','loto_not_validated','msg','Consignation LOTO requise mais non validée par une personne habilitée');
    else
      warnings := warnings || jsonb_build_object('cat','loto','code','loto_not_validated','msg','Consignation LOTO requise mais non validée');
    end if;
  elsif w.loto_required and coalesce(trim(w.loto_reference),'') = '' then
    blocking := blocking || jsonb_build_object('cat','loto','code','loto_no_reference','msg','Référence de procédure de consignation manquante');
  else score := score + 10; cats := cats || '{"loto":true}'; end if;
  if w.permit_required and w.permit_validated_at is null then
    blocking := blocking || jsonb_build_object('cat','loto','code','permit_not_validated','msg','Permis de travail requis mais non validé');
  end if;
  -- 9. Affectation et planning
  if n_assign = 0 and w.team_id is null then
    warnings := warnings || jsonb_build_object('cat','affectation','code','no_assignment','msg','Aucune équipe ni technicien affecté');
  else score := score + 10; cats := cats || '{"affectation":true}'; end if;

  return jsonb_build_object('score', least(score, 100), 'blocking', blocking, 'warnings', warnings, 'infos', infos,
                            'ready', jsonb_array_length(blocking) = 0, 'categories', cats);
end $$;

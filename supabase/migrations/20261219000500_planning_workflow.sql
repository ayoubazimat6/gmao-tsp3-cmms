-- =============================================================================
-- GMAO TSP3 — 0500 : planning hebdomadaire, contrôles, diffusion versionnée,
--                    accusés de réception, exécution, notifications, alertes
-- =============================================================================

create type public.plan_status as enum ('brouillon','pret_a_valider','valide','diffuse','modifie_apres_diffusion','cloture','annule');
create type public.slot_code as enum ('NORMAL','S1','S2','S3');   -- Normal, Poste 1 (06–14), Poste 2 (14–22), Poste 3 (22–06)

-- ---------------------------------------------------------------------------
-- Notifications (canal interne ; e-mail / push seulement si réellement configurés)
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id),
  type text not null,
  priority text not null default 'normal' check (priority in ('basse','normal','haute','critique')),
  title text not null,
  body text,
  entity text, entity_id uuid,
  link text,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index notifications_dedupe on public.notifications(recipient_id, dedupe_key) where dedupe_key is not null;
create index on public.notifications(recipient_id, read_at);

create table public.notification_preferences (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  in_app boolean not null default true,
  email boolean not null default false,
  primary key (profile_id, type)
);

create or replace function app.notify(p_recipient uuid, p_type text, p_priority text, p_title text, p_body text,
  p_entity text, p_entity_id uuid, p_link text, p_dedupe text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_recipient is null then return; end if;
  insert into public.notifications(recipient_id, type, priority, title, body, entity, entity_id, link, dedupe_key)
  values (p_recipient, p_type, p_priority, p_title, p_body, p_entity, p_entity_id, p_link, p_dedupe)
  on conflict (recipient_id, dedupe_key) where dedupe_key is not null do nothing;
end $$;

create or replace function app.notify_perm(p_perm text, p_type text, p_priority text, p_title text, p_body text,
  p_entity text, p_entity_id uuid, p_link text, p_dedupe text default null)
returns void language sql security definer set search_path = public, app as $$
  select app.notify(x.user_id, p_type, p_priority, p_title, p_body, p_entity, p_entity_id, p_link, p_dedupe)
  from (select distinct ur.user_id from public.user_roles ur
        join public.profiles p on p.id = ur.user_id and p.is_active
        join public.role_permissions rp on rp.role_code = ur.role_code and rp.permission_code = p_perm) x;
$$;

create or replace function public.mark_notifications_read(p_ids uuid[] default null) returns integer
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.notifications set read_at = now()
   where recipient_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids));
  get diagnostics n = row_count; return n;
end $$;

-- ---------------------------------------------------------------------------
-- Plans hebdomadaires
-- ---------------------------------------------------------------------------
create table public.weekly_plans (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id),
  week_start date not null check (extract(isodow from week_start) = 1),
  title text,
  status public.plan_status not null default 'brouillon',
  publish_deadline timestamptz,
  validated_by uuid, validated_at timestamptz,
  current_version integer not null default 0,
  notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1,
  unique (site_id, week_start)
);
create trigger trg_plans_touch before insert or update on public.weekly_plans for each row execute function app.touch_row();
create trigger trg_audit_plans after insert or update or delete on public.weekly_plans for each row execute function app.audit_row();

create or replace function app.guard_plan_status() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status and coalesce(current_setting('app.plan_transition', true), '') <> 'on' then
    raise exception 'Le statut d''un plan ne change que par plan_set_status / publish_plan' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
create trigger trg_plans_guard before update on public.weekly_plans for each row execute function app.guard_plan_status();

create table public.plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.weekly_plans(id) on delete cascade,
  work_order_id uuid not null references public.work_orders(id),
  day_index smallint not null check (day_index between 0 and 6),   -- 0 = lundi
  slot public.slot_code not null default 'NORMAL',
  planned_hours numeric check (planned_hours is null or planned_hours > 0),
  team_id uuid references public.teams(id),
  notes text,
  sort integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid, updated_by uuid, version integer not null default 1,
  unique (plan_id, work_order_id, day_index, slot)
);
create index on public.plan_items(plan_id);
create trigger trg_items_touch before insert or update on public.plan_items for each row execute function app.touch_row();
create trigger trg_audit_plan_items after insert or update or delete on public.plan_items for each row execute function app.audit_row();
alter table public.work_order_assignments add constraint woa_plan_item_fk foreign key (plan_item_id) references public.plan_items(id) on delete cascade;
create unique index woa_unique_staff on public.work_order_assignments(work_order_id, coalesce(plan_item_id,'00000000-0000-0000-0000-000000000000'::uuid), staff_id) where staff_id is not null;

-- Toute modification d'un plan validé ou diffusé invalide la validation (rediffusion contrôlée)
create or replace function app.plan_items_changed() returns trigger language plpgsql security definer set search_path = public as $$
declare
  r jsonb := coalesce(to_jsonb(new), to_jsonb(old));
  v_plan uuid; v_status public.plan_status;
begin
  if tg_table_name = 'work_order_assignments' then
    select pi.plan_id into v_plan from public.plan_items pi where pi.id = (r->>'plan_item_id')::uuid;
    if v_plan is null then return null; end if;
  else
    v_plan := (r->>'plan_id')::uuid;
  end if;
  select status into v_status from public.weekly_plans where id = v_plan;
  perform set_config('app.plan_transition', 'on', true);
  if v_status = 'diffuse' then
    update public.weekly_plans set status = 'modifie_apres_diffusion' where id = v_plan;
  elsif v_status in ('valide','pret_a_valider') then
    update public.weekly_plans set status = 'brouillon', validated_by = null, validated_at = null where id = v_plan;
  end if;
  perform set_config('app.plan_transition', 'off', true);
  return null;
end $$;
create trigger trg_plan_items_changed after insert or update or delete on public.plan_items
  for each row execute function app.plan_items_changed();
create trigger trg_plan_assign_changed after insert or delete on public.work_order_assignments
  for each row execute function app.plan_items_changed();

create table public.plan_versions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.weekly_plans(id),
  version_no integer not null,
  snapshot jsonb not null,               -- copie figée du plan diffusé (référence des documents)
  check_result jsonb,
  published_by uuid, published_at timestamptz not null default now(),
  superseded_at timestamptz,
  unique (plan_id, version_no)
);

create table public.plan_recipients (
  id uuid primary key default gen_random_uuid(),
  plan_version_id uuid not null references public.plan_versions(id),
  staff_id uuid not null references public.staff(id),
  profile_id uuid references public.profiles(id),
  items_count integer not null default 0,
  notified_at timestamptz,
  first_viewed_at timestamptz,
  unique (plan_version_id, staff_id)
);

-- ---------------------------------------------------------------------------
-- Rotation des postes et disponibilités
-- ---------------------------------------------------------------------------
create or replace function app.rotation_post(p_group text, p_date date) returns text
language plpgsql stable security definer set search_path = public, app as $$
declare r jsonb := app.setting('planning.rotation', null); n int; d int; off int;
begin
  if p_group is null or p_group = 'Normal' or r is null then return null; end if;
  n := jsonb_array_length(r->'pattern');
  d := p_date - (r->>'anchor')::date;
  off := coalesce((r->'offsets'->>p_group)::int, 0);
  return r->'pattern'->>((((d + off) % n) + n) % n);
end $$;

create or replace function app.staff_capacity(p_staff uuid, p_day int) returns numeric
language sql stable security definer set search_path = public, app as $$
  select case when s.shift_group = 'Normal'
    then coalesce((app.setting('planning.normal_hours', '[8,8,8,8,8,4,0]'::jsonb)->>p_day)::numeric, 8)
    else s.daily_capacity_h end
  from public.staff s where s.id = p_staff;
$$;

-- ---------------------------------------------------------------------------
-- Contrôle complet d'un plan : erreurs bloquantes / avertissements / informations
-- ---------------------------------------------------------------------------
create or replace function public.plan_check(p_plan uuid) returns jsonb
language plpgsql stable security definer set search_path = public, app as $$
declare
  p public.weekly_plans;
  blocking jsonb := '[]'::jsonb; warnings jsonb := '[]'::jsonb; infos jsonb := '[]'::jsonb;
  it record; r jsonb; e jsonb; x record;
  n_items int;
begin
  if auth.uid() is not null and not app.has_perm('planning.read') then
    raise exception 'Permission refusée' using errcode = 'insufficient_privilege';
  end if;
  select * into p from public.weekly_plans where id = p_plan;
  if not found then raise exception 'Plan introuvable'; end if;
  select count(*) into n_items from public.plan_items where plan_id = p_plan;
  if n_items = 0 then
    blocking := blocking || jsonb_build_object('code','empty_plan','msg','Le plan ne contient aucun travail');
  end if;

  for it in
    select pi.*, w.number, w.title, w.status as wo_status, w.estimated_duration_h, w.team_id as wo_team
    from public.plan_items pi join public.work_orders w on w.id = pi.work_order_id where pi.plan_id = p_plan
  loop
    -- qualité de préparation de l'OT
    r := public.wo_readiness(it.work_order_id);
    for e in select * from jsonb_array_elements(r->'blocking') loop
      blocking := blocking || (e || jsonb_build_object('item_id', it.id, 'wo', it.number));
    end loop;
    for e in select * from jsonb_array_elements(r->'warnings') loop
      if e->>'code' <> 'no_assignment' then
        warnings := warnings || (e || jsonb_build_object('item_id', it.id, 'wo', it.number));
      end if;
    end loop;
    if it.wo_status in ('annule','cloture','refuse') then
      blocking := blocking || jsonb_build_object('code','wo_closed','item_id',it.id,'wo',it.number,'msg','OT annulé, refusé ou clôturé présent dans le plan');
    end if;
    -- affectation identifiée
    if it.team_id is null and not exists (select 1 from public.work_order_assignments a where a.plan_item_id = it.id) then
      blocking := blocking || jsonb_build_object('code','no_assignee','item_id',it.id,'wo',it.number,'msg','Aucun technicien ni équipe affecté');
    end if;
    if coalesce(it.planned_hours, it.estimated_duration_h) is null then
      blocking := blocking || jsonb_build_object('code','no_hours','item_id',it.id,'wo',it.number,'msg','Durée planifiée manquante');
    end if;
    -- personnes : indisponibilité, repos, poste, habilitations
    for x in
      select s.id, s.full_name, s.shift_group, s.status, s.archived_at
      from public.work_order_assignments a join public.staff s on s.id = a.staff_id where a.plan_item_id = it.id
    loop
      if x.archived_at is not null or x.status <> 'actif' then
        blocking := blocking || jsonb_build_object('code','staff_inactive','item_id',it.id,'wo',it.number,'msg', x.full_name || ' est inactif/archivé');
      end if;
      if exists (select 1 from public.staff_unavailability u where u.staff_id = x.id and (p.week_start + it.day_index) between u.starts_on and u.ends_on) then
        blocking := blocking || jsonb_build_object('code','staff_unavailable','item_id',it.id,'wo',it.number,'msg', x.full_name || ' est déclaré indisponible ce jour');
      end if;
      if x.shift_group = 'Normal' and it.slot = 'NORMAL' and app.staff_capacity(x.id, it.day_index) = 0 then
        warnings := warnings || jsonb_build_object('code','rest_day','item_id',it.id,'wo',it.number,'msg', x.full_name || ' : jour de repos (horaire normal)');
      elsif x.shift_group <> 'Normal' then
        if app.rotation_post(x.shift_group, p.week_start + it.day_index) = 'R' then
          warnings := warnings || jsonb_build_object('code','rest_day','item_id',it.id,'wo',it.number,'msg', x.full_name || ' : équipe au repos ce jour');
        elsif it.slot <> 'NORMAL' and app.rotation_post(x.shift_group, p.week_start + it.day_index) is distinct from it.slot::text then
          warnings := warnings || jsonb_build_object('code','off_shift','item_id',it.id,'wo',it.number,'msg', x.full_name || ' n''est pas de service sur ce poste');
        end if;
      end if;
      -- compétences exigeant une habilitation valide
      if exists (
        select 1 from public.work_order_required_skills rs join public.skills sk on sk.id = rs.skill_id and sk.requires_certification
        where rs.work_order_id = it.work_order_id
          and not exists (select 1 from public.certifications c where c.staff_id = x.id and c.skill_id = sk.id
                          and (c.expires_on is null or c.expires_on >= p.week_start + it.day_index))
      ) then
        blocking := blocking || jsonb_build_object('code','missing_certification','item_id',it.id,'wo',it.number,'msg', x.full_name || ' : habilitation requise absente ou expirée');
      end if;
    end loop;
  end loop;

  -- double affectation (même personne, même jour, même poste, travaux différents)
  for x in
    select s.full_name, pi.day_index, pi.slot, count(distinct pi.id) n
    from public.plan_items pi join public.work_order_assignments a on a.plan_item_id = pi.id join public.staff s on s.id = a.staff_id
    where pi.plan_id = p_plan group by s.full_name, pi.day_index, pi.slot having count(distinct pi.id) > 1
  loop
    warnings := warnings || jsonb_build_object('code','double_booking','msg', x.full_name || ' affecté à ' || x.n || ' travaux le jour ' || (x.day_index+1) || ' / ' || x.slot);
  end loop;
  -- surcharge (heures/jour > capacité)
  for x in
    select s.id, s.full_name, pi.day_index, sum(coalesce(pi.planned_hours, w.estimated_duration_h, 0)) h
    from public.plan_items pi join public.work_orders w on w.id = pi.work_order_id
    join public.work_order_assignments a on a.plan_item_id = pi.id join public.staff s on s.id = a.staff_id
    where pi.plan_id = p_plan group by s.id, s.full_name, pi.day_index
  loop
    if x.h > coalesce(app.staff_capacity(x.id, x.day_index), 8) and coalesce(app.staff_capacity(x.id, x.day_index), 8) > 0 then
      warnings := warnings || jsonb_build_object('code','overload','msg', x.full_name || ' : ' || x.h || ' h planifiées > capacité ' || app.staff_capacity(x.id, x.day_index) || ' h (jour ' || (x.day_index+1) || ')');
    end if;
  end loop;
  -- même OT planifié plusieurs fois
  for x in select w.number, count(*) n from public.plan_items pi join public.work_orders w on w.id = pi.work_order_id
           where pi.plan_id = p_plan group by w.number having count(*) > 1 loop
    warnings := warnings || jsonb_build_object('code','duplicate_item','msg','OT ' || x.number || ' planifié ' || x.n || ' fois (vérifier qu''il ne s''agit pas d''un doublon)');
  end loop;
  -- travaux simultanés sur un même équipement
  for x in
    select e.tag, pi.day_index, pi.slot, count(distinct pi.work_order_id) n
    from public.plan_items pi join public.work_order_equipment we on we.work_order_id = pi.work_order_id join public.equipment e on e.id = we.equipment_id
    where pi.plan_id = p_plan group by e.tag, pi.day_index, pi.slot having count(distinct pi.work_order_id) > 1
  loop
    infos := infos || jsonb_build_object('code','same_equipment','msg', x.n || ' travaux simultanés sur ' || x.tag || ' (jour ' || (x.day_index+1) || ' / ' || x.slot || ')');
  end loop;

  return jsonb_build_object('blocking', blocking, 'warnings', warnings, 'infos', infos,
    'ok', jsonb_array_length(blocking) = 0, 'checked_at', now());
end $$;

-- ---------------------------------------------------------------------------
-- Transitions d'un plan (hors diffusion)
-- ---------------------------------------------------------------------------
create or replace function public.plan_set_status(p_plan uuid, p_status public.plan_status, p_comment text default null)
returns jsonb language plpgsql security definer set search_path = public, app as $$
declare p public.weekly_plans; chk jsonb;
begin
  select * into p from public.weekly_plans where id = p_plan for update;
  if not found then raise exception 'Plan introuvable'; end if;
  if p_status = 'pret_a_valider' then
    if not app.has_perm('planning.edit') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
    if p.status not in ('brouillon','modifie_apres_diffusion') then raise exception 'Transition interdite depuis %', p.status; end if;
  elsif p_status = 'valide' then
    if not app.has_perm('planning.validate') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
    if p.status not in ('brouillon','pret_a_valider','modifie_apres_diffusion') then raise exception 'Transition interdite depuis %', p.status; end if;
    chk := public.plan_check(p_plan);
    if not (chk->>'ok')::boolean then
      return jsonb_build_object('ok', false, 'reason', 'blocking', 'check', chk);
    end if;
  elsif p_status = 'brouillon' then
    if not app.has_perm('planning.edit') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
    if p.status not in ('pret_a_valider','valide') then raise exception 'Transition interdite depuis %', p.status; end if;
  elsif p_status in ('cloture','annule') then
    if not app.has_perm('planning.validate') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  else
    raise exception 'Utiliser publish_plan pour diffuser';
  end if;
  perform set_config('app.plan_transition', 'on', true);
  update public.weekly_plans set status = p_status,
    validated_by = case when p_status = 'valide' then auth.uid() when p_status = 'brouillon' then null else validated_by end,
    validated_at = case when p_status = 'valide' then now() when p_status = 'brouillon' then null else validated_at end
  where id = p_plan;
  perform set_config('app.plan_transition', 'off', true);
  perform app.audit_event('plan_status', 'weekly_plans', p_plan::text, jsonb_build_object('from', p.status, 'to', p_status), p_comment);
  if p_status = 'valide' then
    perform app.notify_perm('planning.publish', 'plan_a_diffuser', 'haute', 'Plan validé à diffuser',
      'Le plan de la semaine du ' || to_char(p.week_start, 'DD/MM/YYYY') || ' est validé mais pas encore diffusé.', 'weekly_plans', p_plan, '/planning/' || p_plan, 'plan_valide:' || p_plan || ':' || now()::date);
  end if;
  return jsonb_build_object('ok', true, 'status', p_status);
end $$;

-- ---------------------------------------------------------------------------
-- « Valider et diffuser le plan » : transaction unique, version figée,
-- vues destinataires, notifications, journal.
-- ---------------------------------------------------------------------------
create or replace function public.publish_plan(p_plan uuid, p_confirm_warnings boolean default false)
returns jsonb language plpgsql security definer set search_path = public, app as $$
declare
  p public.weekly_plans; chk jsonb; v_no int; v_version uuid; v_prev public.plan_versions; v_snapshot jsonb;
  v_recipients int := 0; rec record;
begin
  if not app.has_perm('planning.publish') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  select * into p from public.weekly_plans where id = p_plan for update;
  if not found then raise exception 'Plan introuvable'; end if;
  if p.status <> 'valide' then
    return jsonb_build_object('ok', false, 'reason', 'not_validated', 'msg', 'Seul un plan validé peut être diffusé (statut actuel : ' || p.status || ')');
  end if;
  chk := public.plan_check(p_plan);
  if not (chk->>'ok')::boolean then
    return jsonb_build_object('ok', false, 'reason', 'blocking', 'check', chk);
  end if;
  if jsonb_array_length(chk->'warnings') > 0 and not p_confirm_warnings then
    return jsonb_build_object('ok', false, 'reason', 'confirm_warnings', 'check', chk);
  end if;
  if jsonb_array_length(chk->'warnings') > 0 and not app.has_perm('planning.publish_with_warnings') then
    raise exception 'Permission refusée : diffusion avec avertissements' using errcode = 'insufficient_privilege';
  end if;

  -- 1. instantané figé
  select jsonb_build_object(
    'plan', jsonb_build_object('id', p.id, 'week_start', p.week_start, 'title', p.title),
    'items', coalesce(jsonb_agg(jsonb_build_object(
      'item_id', pi.id, 'day_index', pi.day_index, 'slot', pi.slot, 'planned_hours', coalesce(pi.planned_hours, w.estimated_duration_h),
      'team', t.name, 'notes', pi.notes,
      'wo', jsonb_build_object('id', w.id, 'number', w.number, 'title', w.title, 'type', w.wo_type, 'priority', w.priority,
             'specialty', w.specialty, 'acceptance_criteria', w.acceptance_criteria, 'loto_required', w.loto_required,
             'loto_status', w.loto_status, 'loto_reference', w.loto_reference, 'prerequisites', w.prerequisites),
      'equipment', (select coalesce(jsonb_agg(jsonb_build_object('tag', e.tag, 'name', coalesce(e.name_fr, e.name_en))), '[]') from public.work_order_equipment we join public.equipment e on e.id = we.equipment_id where we.work_order_id = w.id),
      'operations', (select coalesce(jsonb_agg(jsonb_build_object('seq', o.seq, 'description', o.description, 'expected_result', o.expected_result) order by o.seq), '[]') from public.work_order_operations o where o.work_order_id = w.id),
      'assignees', (select coalesce(jsonb_agg(jsonb_build_object('staff_id', s.id, 'name', s.full_name)), '[]') from public.work_order_assignments a join public.staff s on s.id = a.staff_id where a.plan_item_id = pi.id)
    ) order by pi.day_index, pi.slot, pi.sort), '[]'::jsonb))
  into v_snapshot
  from public.plan_items pi join public.work_orders w on w.id = pi.work_order_id left join public.teams t on t.id = pi.team_id
  where pi.plan_id = p_plan;

  -- 2. version (l'ancienne est marquée remplacée)
  select * into v_prev from public.plan_versions where plan_id = p_plan and superseded_at is null order by version_no desc limit 1;
  update public.plan_versions set superseded_at = now() where plan_id = p_plan and superseded_at is null;
  v_no := p.current_version + 1;
  insert into public.plan_versions(plan_id, version_no, snapshot, check_result, published_by)
  values (p_plan, v_no, v_snapshot, chk, auth.uid()) returning id into v_version;

  -- 3. statut des OT
  perform set_config('app.wo_transition', 'on', true);
  insert into public.work_order_events(work_order_id, event_type, from_status, to_status, comment)
  select w.id, 'status_change', w.status, 'diffuse', 'Diffusion du plan v' || v_no
  from public.work_orders w where w.id in (select work_order_id from public.plan_items where plan_id = p_plan)
    and w.status in ('brouillon','a_completer','pret_a_valider','valide','a_diffuser','reporte');
  update public.work_orders set status = 'diffuse'
  where id in (select work_order_id from public.plan_items where plan_id = p_plan)
    and status in ('brouillon','a_completer','pret_a_valider','valide','a_diffuser','reporte');
  perform set_config('app.wo_transition', 'off', true);

  -- 4. rediffusion : les affectations modifiées depuis la version précédente redeviennent « non consultées »
  if v_prev.id is not null then
    update public.work_order_assignments a set ack_status = 'non_consulte', viewed_at = null, acked_at = null
    from public.plan_items pi
    where a.plan_item_id = pi.id and pi.plan_id = p_plan and (pi.updated_at > v_prev.published_at or a.assigned_at > v_prev.published_at);
  end if;

  -- 5. destinataires (personnes affectées + membres actifs des équipes affectées)
  for rec in
    with targets as (
      select a.staff_id, pi.id item from public.plan_items pi join public.work_order_assignments a on a.plan_item_id = pi.id
      where pi.plan_id = p_plan and a.staff_id is not null
      union
      select s.id, pi.id from public.plan_items pi join public.staff s on s.team_id = pi.team_id
      where pi.plan_id = p_plan and s.is_executor and s.status = 'actif' and s.archived_at is null
        and not exists (select 1 from public.work_order_assignments a where a.plan_item_id = pi.id and a.staff_id is not null)
    )
    select t.staff_id, s.profile_id, count(distinct t.item) n from targets t join public.staff s on s.id = t.staff_id group by t.staff_id, s.profile_id
  loop
    insert into public.plan_recipients(plan_version_id, staff_id, profile_id, items_count, notified_at)
    values (v_version, rec.staff_id, rec.profile_id, rec.n, case when rec.profile_id is not null then now() end);
    perform app.notify(rec.profile_id, 'plan_publie', 'haute',
      'Nouveau plan diffusé (semaine du ' || to_char(p.week_start, 'DD/MM/YYYY') || ')',
      rec.n || ' travail(aux) vous sont affectés. Merci de confirmer leur prise en charge.', 'weekly_plans', p_plan, '/mes-taches', null);
    v_recipients := v_recipients + 1;
  end loop;

  -- 6. plan diffusé
  perform set_config('app.plan_transition', 'on', true);
  update public.weekly_plans set status = 'diffuse', current_version = v_no where id = p_plan;
  perform set_config('app.plan_transition', 'off', true);
  perform app.audit_event('plan_publie', 'weekly_plans', p_plan::text,
    jsonb_build_object('version', v_no, 'recipients', v_recipients, 'warnings_confirmed', p_confirm_warnings, 'replaces', v_prev.version_no));

  return jsonb_build_object('ok', true, 'version', v_no, 'version_id', v_version, 'recipients', v_recipients, 'check', chk);
end $$;

-- ---------------------------------------------------------------------------
-- Espace technicien : consultation, accusé de réception, exécution, compte rendu
-- ---------------------------------------------------------------------------
create or replace function app.is_assignee(p_assignment uuid) returns boolean
language sql stable security definer set search_path = public, app as $$
  select exists (
    select 1 from public.work_order_assignments a
    where a.id = p_assignment and (a.staff_id = app.my_staff_id()
      or (a.staff_id is null and a.team_id = (select team_id from public.staff where id = app.my_staff_id()))));
$$;

create or replace function app.is_wo_assignee(p_wo uuid) returns boolean
language sql stable security definer set search_path = public, app as $$
  select app.my_staff_id() is not null and exists (
    select 1 from public.work_order_assignments a
    left join public.plan_items pi on pi.id = a.plan_item_id
    left join public.weekly_plans wp on wp.id = pi.plan_id
    where a.work_order_id = p_wo
      and (a.staff_id = app.my_staff_id() or (a.staff_id is null and a.team_id = (select team_id from public.staff where id = app.my_staff_id())))
      -- un travail planifié n'est visible par l'exécutant qu'une fois le plan diffusé
      and (a.plan_item_id is null or wp.current_version > 0));
$$;

create or replace function public.mark_assignment_viewed(p_assignment uuid) returns void
language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_assignee(p_assignment) then raise exception 'Non affecté à ce travail' using errcode = 'insufficient_privilege'; end if;
  update public.work_order_assignments set viewed_at = coalesce(viewed_at, now()),
    ack_status = case when ack_status = 'non_consulte' then 'consulte' else ack_status end
  where id = p_assignment;
  update public.plan_recipients r set first_viewed_at = coalesce(first_viewed_at, now())
  from public.work_order_assignments a join public.plan_items pi on pi.id = a.plan_item_id
  join public.plan_versions v on v.plan_id = pi.plan_id and v.superseded_at is null
  where a.id = p_assignment and r.plan_version_id = v.id and r.staff_id = app.my_staff_id();
end $$;

create or replace function app.wo_status_change(p_wo uuid, p_to public.wo_status, p_comment text, p_payload jsonb default null, p_event text default 'status_change')
returns void language plpgsql security definer set search_path = public, app as $$
declare v_from public.wo_status;
begin
  select status into v_from from public.work_orders where id = p_wo for update;
  perform set_config('app.wo_transition', 'on', true);
  update public.work_orders set status = p_to,
    closed_by = case when p_to = 'cloture' then auth.uid() else closed_by end,
    closed_at = case when p_to = 'cloture' then now() else closed_at end
  where id = p_wo;
  perform set_config('app.wo_transition', 'off', true);
  insert into public.work_order_events(work_order_id, event_type, from_status, to_status, comment, payload)
  values (p_wo, p_event, v_from, p_to, p_comment, p_payload);
end $$;

create or replace function public.ack_assignment(p_assignment uuid, p_status public.ack_status, p_comment text default null)
returns void language plpgsql security definer set search_path = public, app as $$
declare a public.work_order_assignments; w public.work_orders;
begin
  if not app.is_assignee(p_assignment) then raise exception 'Non affecté à ce travail' using errcode = 'insufficient_privilege'; end if;
  if p_status = 'non_consulte' then raise exception 'Statut invalide'; end if;
  if p_status in ('clarification','bloque','indisponible') and coalesce(trim(p_comment),'') = '' then
    raise exception 'Un commentaire est obligatoire pour ce choix';
  end if;
  select * into a from public.work_order_assignments where id = p_assignment;
  select * into w from public.work_orders where id = a.work_order_id;
  update public.work_order_assignments set ack_status = p_status, acked_at = now(), viewed_at = coalesce(viewed_at, now()),
    ack_comment = p_comment where id = p_assignment;
  insert into public.work_order_events(work_order_id, event_type, comment, payload)
  values (a.work_order_id, case when p_status = 'clarification' then 'clarification' else 'ack' end, p_comment,
          jsonb_build_object('ack', p_status, 'assignment', p_assignment, 'staff', app.my_staff_id()));
  if p_status = 'accepte' and w.status = 'diffuse' then
    perform app.wo_status_change(w.id, 'pris_en_charge', 'Prise en charge par le technicien');
  end if;
  if p_status in ('clarification','bloque','indisponible') then
    perform app.notify_perm('planning.edit', 'clarification', 'haute',
      w.number || ' : ' || case p_status when 'clarification' then 'clarification demandée' when 'bloque' then 'bloqué / prérequis manquant' else 'technicien indisponible' end,
      p_comment, 'work_orders', w.id, '/ot/' || w.id, null);
  end if;
  perform app.audit_event('ack_' || p_status, 'work_order_assignments', p_assignment::text, jsonb_build_object('wo', w.number), p_comment);
end $$;

create or replace function public.answer_clarification(p_event uuid, p_answer text) returns void
language plpgsql security definer set search_path = public, app as $$
declare e public.work_order_events; v_profile uuid;
begin
  if not app.has_perm('planning.edit') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  select * into e from public.work_order_events where id = p_event and event_type = 'clarification';
  if not found then raise exception 'Demande introuvable'; end if;
  update public.work_order_events set resolved_at = now(), resolved_by = auth.uid() where id = p_event;
  insert into public.work_order_events(work_order_id, event_type, comment, payload)
  values (e.work_order_id, 'clarification_answer', p_answer, jsonb_build_object('question', p_event));
  select profile_id into v_profile from public.staff where id = (e.payload->>'staff')::uuid;
  perform app.notify(v_profile, 'clarification_reponse', 'normal', 'Réponse à votre demande de clarification', p_answer, 'work_orders', e.work_order_id, '/mes-taches/' || e.work_order_id, null);
end $$;

-- Transitions d'exécution et de préparation (contrôle par rôle) ------------------------
create or replace function public.wo_transition(p_wo uuid, p_to public.wo_status, p_comment text default null)
returns void language plpgsql security definer set search_path = public, app as $$
declare w public.work_orders; assignee boolean; supervisor boolean; r jsonb;
begin
  select * into w from public.work_orders where id = p_wo for update;
  if not found then raise exception 'OT introuvable'; end if;
  assignee := app.is_wo_assignee(p_wo);
  supervisor := app.has_perm('work_orders.supervise');

  if p_to in ('en_cours') then
    if not (assignee or supervisor) then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
    if w.status not in ('diffuse','pris_en_charge','en_pause','bloque','attente_pdr','attente_consignation') then raise exception 'Démarrage impossible depuis %', w.status; end if;
    if w.loto_required and w.loto_status <> 'valide' then raise exception 'Consignation LOTO non validée : démarrage interdit'; end if;
    if w.permit_required and w.permit_validated_at is null then raise exception 'Permis de travail non validé : démarrage interdit'; end if;
  elsif p_to in ('en_pause','bloque','attente_pdr','attente_consignation') then
    if not (assignee or supervisor) then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
    if coalesce(trim(p_comment),'') = '' then raise exception 'Motif obligatoire'; end if;
    if w.status not in ('diffuse','pris_en_charge','en_cours','en_pause') then raise exception 'Transition impossible depuis %', w.status; end if;
    perform app.notify_perm('work_orders.supervise', 'ot_bloque', case when p_to = 'en_pause' then 'normal' else 'haute' end,
      w.number || ' : ' || replace(p_to::text, '_', ' '), p_comment, 'work_orders', w.id, '/ot/' || w.id, null);
  elsif p_to in ('a_completer','pret_a_valider','brouillon') then
    if not app.has_perm('work_orders.update') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
    if w.status not in ('brouillon','a_completer','pret_a_valider','valide','refuse','reporte') then raise exception 'Transition impossible depuis %', w.status; end if;
  elsif p_to = 'valide' then
    if not app.has_perm('work_orders.validate') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
    if w.status not in ('brouillon','a_completer','pret_a_valider','reporte') then raise exception 'Transition impossible depuis %', w.status; end if;
    r := public.wo_readiness(p_wo);
    if not (r->>'ready')::boolean then raise exception 'OT incomplet : %', (select string_agg(x->>'msg', ' ; ') from jsonb_array_elements(r->'blocking') x); end if;
    update public.work_orders set validated_by = auth.uid(), validated_at = now() where id = p_wo;
  elsif p_to = 'refuse' then
    if not app.has_perm('work_orders.validate') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
    if coalesce(trim(p_comment),'') = '' then raise exception 'Motif obligatoire'; end if;
  elsif p_to = 'reporte' then
    if not app.has_perm('planning.edit') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
    if coalesce(trim(p_comment),'') = '' then raise exception 'Motif de report obligatoire'; end if;
    if w.status in ('cloture','annule') then raise exception 'OT clos'; end if;
  elsif p_to = 'annule' then
    if not app.has_perm('work_orders.cancel') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
    if coalesce(trim(p_comment),'') = '' then raise exception 'Motif obligatoire'; end if;
    if w.status = 'cloture' then raise exception 'OT clôturé'; end if;
  elsif p_to = 'pris_en_charge' then
    if not supervisor then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
    if w.status not in ('bloque','attente_pdr','attente_consignation','en_pause') then raise exception 'Transition impossible depuis %', w.status; end if;
  elsif p_to = 'cloture' or p_to = 'termine_technique' or p_to = 'diffuse' then
    raise exception 'Utiliser submit_report / close_work_order / publish_plan';
  else
    if not supervisor then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  end if;
  perform app.wo_status_change(p_wo, p_to, p_comment);
end $$;

-- Compte rendu + consommation de pièces (mouvements traçables) -------------------------
create or replace function public.submit_report(
  p_wo uuid, p_result public.report_result, p_operations_done text, p_observations text, p_diagnosis text,
  p_measurements jsonb, p_actual_duration_h numeric, p_participants text, p_anomaly text, p_recommendation text,
  p_not_done_reason text, p_parts jsonb default '[]'::jsonb, p_done_operations uuid[] default '{}')
returns uuid language plpgsql security definer set search_path = public, app as $$
declare w public.work_orders; v_id uuid; part jsonb;
begin
  select * into w from public.work_orders where id = p_wo for update;
  if not found then raise exception 'OT introuvable'; end if;
  if not (app.is_wo_assignee(p_wo) or app.has_perm('work_orders.supervise')) then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  if w.status not in ('en_cours','en_pause','pris_en_charge','bloque') then raise exception 'Compte rendu impossible depuis le statut %', w.status; end if;
  if p_result <> 'realise' and coalesce(trim(p_not_done_reason),'') = '' then raise exception 'Motif de non-réalisation obligatoire'; end if;
  if p_actual_duration_h is null then raise exception 'Durée réelle obligatoire'; end if;

  insert into public.work_order_reports(work_order_id, result, operations_done, observations, diagnosis, measurements,
    actual_duration_h, participants, anomaly_found, recommendation, not_done_reason)
  values (p_wo, p_result, p_operations_done, p_observations, p_diagnosis, coalesce(p_measurements, '[]'::jsonb),
    p_actual_duration_h, p_participants, p_anomaly, p_recommendation, p_not_done_reason)
  on conflict (work_order_id) do update set result = excluded.result, operations_done = excluded.operations_done,
    observations = excluded.observations, diagnosis = excluded.diagnosis, measurements = excluded.measurements,
    actual_duration_h = excluded.actual_duration_h, participants = excluded.participants, anomaly_found = excluded.anomaly_found,
    recommendation = excluded.recommendation, not_done_reason = excluded.not_done_reason, submitted_at = now(), submitted_by = auth.uid(),
    verified_by = null, verified_at = null
  returning id into v_id;

  update public.work_order_operations set done = true, done_by = auth.uid(), done_at = now()
   where work_order_id = p_wo and id = any(p_done_operations);

  for part in select * from jsonb_array_elements(coalesce(p_parts, '[]'::jsonb)) loop
    insert into public.stock_movements(item_id, move_type, quantity, reason, work_order_id, reference)
    values ((part->>'item_id')::uuid, 'sortie_ot', (part->>'quantity')::numeric, 'Consommation OT ' || w.number, p_wo, w.number);
    update public.stock_reservations set status = 'consommee'
     where work_order_id = p_wo and item_id = (part->>'item_id')::uuid and status = 'active';
  end loop;

  perform app.wo_status_change(p_wo, 'termine_technique', 'Compte rendu transmis (' || p_result || ')');
  perform app.notify_perm('work_orders.close', 'validation_attendue', 'normal', w.number || ' : compte rendu à vérifier',
    w.title, 'work_orders', w.id, '/ot/' || w.id, 'verif:' || w.id || ':' || v_id);
  return v_id;
end $$;

create or replace function public.close_work_order(p_wo uuid, p_accept boolean, p_comment text default null)
returns void language plpgsql security definer set search_path = public, app as $$
declare w public.work_orders; rep public.work_order_reports;
begin
  if not app.has_perm('work_orders.close') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  select * into w from public.work_orders where id = p_wo for update;
  if w.status not in ('termine_technique','a_verifier') then raise exception 'Clôture impossible depuis le statut %', w.status; end if;
  select * into rep from public.work_order_reports where work_order_id = p_wo;
  if rep.id is null then raise exception 'Aucun compte rendu'; end if;
  update public.work_order_reports set verified_by = auth.uid(), verified_at = now(), verification_comment = p_comment where id = rep.id;
  if p_accept then
    perform app.wo_status_change(p_wo, 'cloture', coalesce(p_comment, 'Vérifié et clôturé'));
  else
    if coalesce(trim(p_comment),'') = '' then raise exception 'Motif de renvoi obligatoire'; end if;
    perform app.wo_status_change(p_wo, 'en_cours', 'Renvoyé au technicien : ' || p_comment);
  end if;
end $$;

-- LOTO : validation humaine explicite, jamais automatique ---------------------------
create or replace function public.validate_loto(p_wo uuid, p_reference text, p_comment text default null)
returns void language plpgsql security definer set search_path = public, app as $$
begin
  if not app.has_perm('loto.validate') then raise exception 'Permission refusée : validation LOTO' using errcode = 'insufficient_privilege'; end if;
  if coalesce(trim(p_reference),'') = '' then raise exception 'Référence de la procédure de consignation obligatoire'; end if;
  perform set_config('app.loto_validation', 'on', true);
  update public.work_orders set loto_status = 'valide', loto_reference = p_reference,
    loto_validated_by = auth.uid(), loto_validated_at = now() where id = p_wo and loto_required;
  if not found then raise exception 'OT introuvable ou LOTO non requis'; end if;
  perform set_config('app.loto_validation', 'off', true);
  insert into public.work_order_events(work_order_id, event_type, comment, payload)
  values (p_wo, 'loto_validation', p_comment, jsonb_build_object('reference', p_reference));
end $$;

create or replace function public.validate_permit(p_wo uuid, p_reference text) returns void
language plpgsql security definer set search_path = public, app as $$
begin
  if not app.has_perm('loto.validate') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  if coalesce(trim(p_reference),'') = '' then raise exception 'Référence du permis obligatoire'; end if;
  update public.work_orders set permit_reference = p_reference, permit_validated_by = auth.uid(), permit_validated_at = now()
   where id = p_wo and permit_required;
  if not found then raise exception 'OT introuvable ou permis non requis'; end if;
  insert into public.work_order_events(work_order_id, event_type, payload) values (p_wo, 'permit_validation', jsonb_build_object('reference', p_reference));
end $$;

create or replace function public.add_wo_comment(p_wo uuid, p_comment text, p_type text default 'comment', p_payload jsonb default null)
returns void language plpgsql security definer set search_path = public, app as $$
begin
  if p_type not in ('comment','part_request','measurement') then raise exception 'Type invalide'; end if;
  if not (app.is_wo_assignee(p_wo) or app.has_perm('work_orders.update') or app.has_perm('work_orders.supervise')) then
    raise exception 'Permission refusée' using errcode = 'insufficient_privilege';
  end if;
  insert into public.work_order_events(work_order_id, event_type, comment, payload) values (p_wo, p_type, p_comment, p_payload);
  if p_type = 'part_request' then
    perform app.notify_perm('inventory.move', 'demande_piece', 'haute', 'Demande de pièce', p_comment, 'work_orders', p_wo, '/ot/' || p_wo, null);
  end if;
end $$;

-- Création d'un OT depuis un modèle : copie (le modèle peut évoluer sans altérer l'OT)
create or replace function public.create_wo_from_template(p_template uuid, p_equipment uuid[] default '{}', p_title text default null)
returns uuid language plpgsql security definer set search_path = public, app as $$
declare t public.task_templates; v_wo uuid; eq uuid; i int := 0;
begin
  if not app.has_perm('work_orders.create') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  select * into t from public.task_templates where id = p_template and archived_at is null;
  if not found then raise exception 'Modèle introuvable'; end if;
  insert into public.work_orders(title, wo_type, description, acceptance_criteria, specialty, estimated_duration_h, required_people,
    tools, prerequisites, loto_required, loto_status, template_id, template_version, prepared_by)
  values (coalesce(p_title, t.title), t.wo_type, t.description, t.acceptance_criteria, t.specialty, t.estimated_duration_h, t.required_people,
    t.tools, t.prerequisites, t.loto_required, case when t.loto_required then 'a_preparer'::public.loto_status else 'non_requis' end, t.id, t.version, auth.uid())
  returning id into v_wo;
  insert into public.work_order_operations(work_order_id, seq, description, expected_result)
  select v_wo, seq, description, expected_result from public.task_template_operations where template_id = t.id;
  foreach eq in array coalesce(p_equipment, '{}') loop
    i := i + 1;
    insert into public.work_order_equipment(work_order_id, equipment_id, is_primary) values (v_wo, eq, i = 1);
  end loop;
  return v_wo;
end $$;

create or replace function public.convert_request_to_wo(p_request uuid, p_wo_type public.wo_type default 'correctif')
returns uuid language plpgsql security definer set search_path = public, app as $$
declare r public.work_requests; v_wo uuid;
begin
  if not app.has_perm('work_requests.process') then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if;
  select * into r from public.work_requests where id = p_request for update;
  if r.status not in ('nouvelle','en_analyse','acceptee') then raise exception 'DI déjà traitée'; end if;
  insert into public.work_orders(title, wo_type, description, priority, work_request_id, requested_by, prepared_by)
  values (r.title, p_wo_type, r.description, r.priority, r.id, r.requested_by, auth.uid()) returning id into v_wo;
  if r.equipment_id is not null then
    insert into public.work_order_equipment(work_order_id, equipment_id, is_primary) values (v_wo, r.equipment_id, true);
  end if;
  update public.work_requests set status = 'transformee', work_order_id = v_wo where id = p_request;
  return v_wo;
end $$;

-- ---------------------------------------------------------------------------
-- Actions en attente (tableau de bord) et escalades planifiées
-- ---------------------------------------------------------------------------
create or replace function public.pending_actions() returns table(kind text, severity text, entity text, entity_id uuid, label text, detail text, since timestamptz)
language plpgsql stable security definer set search_path = public, app as $$
declare
  h_view numeric := coalesce((app.setting('alerts.unviewed_hours', '4'::jsonb))::numeric, 4);
  h_ack numeric := coalesce((app.setting('alerts.unaccepted_hours', '8'::jsonb))::numeric, 8);
begin
  if not (app.has_perm('planning.read') or app.has_perm('work_orders.supervise')) then return; end if;
  return query
  select 'plan_non_diffuse', 'critique', 'weekly_plans', p.id, 'Plan validé non diffusé — semaine du ' || to_char(p.week_start, 'DD/MM/YYYY'),
         case when p.publish_deadline is not null and p.publish_deadline < now() then 'Échéance de diffusion dépassée' else 'À diffuser' end, p.validated_at
  from public.weekly_plans p where p.status = 'valide'
  union all
  select 'plan_modifie', 'haute', 'weekly_plans', p.id, 'Plan modifié après diffusion — semaine du ' || to_char(p.week_start, 'DD/MM/YYYY'), 'Revalider et rediffuser', p.updated_at
  from public.weekly_plans p where p.status = 'modifie_apres_diffusion'
  union all
  select 'plan_brouillon_proche', 'haute', 'weekly_plans', p.id, 'Plan encore en préparation — semaine du ' || to_char(p.week_start, 'DD/MM/YYYY'), 'Début de semaine dans moins de 48 h', p.updated_at
  from public.weekly_plans p where p.status in ('brouillon','pret_a_valider') and p.week_start - current_date <= 2 and p.week_start >= current_date - 6
  union all
  select 'non_consulte', 'haute', 'work_orders', w.id, w.number || ' non consulté par ' || coalesce(s.full_name, t.name), w.title, v.published_at
  from public.work_order_assignments a join public.work_orders w on w.id = a.work_order_id
  join public.plan_items pi on pi.id = a.plan_item_id join public.plan_versions v on v.plan_id = pi.plan_id and v.superseded_at is null
  left join public.staff s on s.id = a.staff_id left join public.teams t on t.id = a.team_id
  where a.ack_status = 'non_consulte' and w.status not in ('cloture','annule') and v.published_at < now() - make_interval(hours => h_view::int)
  union all
  select 'non_accepte', 'normal', 'work_orders', w.id, w.number || ' consulté mais non accepté par ' || coalesce(s.full_name, t.name), w.title, a.viewed_at
  from public.work_order_assignments a join public.work_orders w on w.id = a.work_order_id
  left join public.staff s on s.id = a.staff_id left join public.teams t on t.id = a.team_id
  where a.ack_status = 'consulte' and w.status not in ('cloture','annule') and a.viewed_at < now() - make_interval(hours => h_ack::int)
  union all
  select 'clarification', 'haute', 'work_orders', w.id, w.number || ' : ' || case e.payload->>'ack' when 'clarification' then 'clarification demandée' when 'bloque' then 'bloqué' else 'indisponibilité signalée' end, e.comment, e.created_at
  from public.work_order_events e join public.work_orders w on w.id = e.work_order_id
  where (e.event_type = 'clarification' or (e.event_type = 'ack' and e.payload->>'ack' in ('bloque','indisponible'))) and e.resolved_at is null
    and w.status not in ('cloture','annule')
  union all
  select 'bloque', 'haute', 'work_orders', w.id, w.number || ' ' || replace(w.status::text, '_', ' '), w.title, w.updated_at
  from public.work_orders w where w.status in ('bloque','attente_pdr','attente_consignation')
  union all
  select 'a_verifier', 'normal', 'work_orders', w.id, w.number || ' : compte rendu à vérifier', w.title, w.updated_at
  from public.work_orders w where w.status in ('termine_technique','a_verifier')
  union all
  select 'reporte_non_replanifie', 'normal', 'work_orders', w.id, w.number || ' reporté, non replanifié', w.title, w.updated_at
  from public.work_orders w where w.status = 'reporte'
  union all
  select 'en_retard', 'haute', 'work_orders', w.id, w.number || ' en retard', w.title, w.due_at
  from public.work_orders w where w.due_at < now() and w.status not in ('cloture','annule','termine_technique','a_verifier')
  union all
  select 'sans_affectation', 'normal', 'work_orders', w.id, w.number || ' planifié sans affectation', w.title, pi.created_at
  from public.plan_items pi join public.work_orders w on w.id = pi.work_order_id join public.weekly_plans p on p.id = pi.plan_id
  where p.status not in ('cloture','annule') and pi.team_id is null
    and not exists (select 1 from public.work_order_assignments a where a.plan_item_id = pi.id);
end $$;

-- Exécutée par pg_cron (voir docs/operations) — jamais par un setTimeout navigateur
create or replace function app.run_escalations() returns integer
language plpgsql security definer set search_path = public, app as $$
declare
  n int := 0; rec record;
  h_urgent numeric := coalesce((app.setting('alerts.urgent_unaccepted_hours', '1'::jsonb))::numeric, 1);
  h_escalate numeric := coalesce((app.setting('alerts.escalate_manager_hours', '4'::jsonb))::numeric, 4);
begin
  -- plans validés non diffusés après l'échéance
  for rec in select p.* from public.weekly_plans p where p.status = 'valide' and p.publish_deadline < now() loop
    perform app.notify_perm('planning.publish', 'plan_non_diffuse', 'critique', 'Plan validé NON diffusé',
      'Semaine du ' || to_char(rec.week_start, 'DD/MM/YYYY') || ' : échéance de diffusion dépassée.', 'weekly_plans', rec.id, '/planning/' || rec.id,
      'plan_late:' || rec.id || ':' || current_date);
    n := n + 1;
  end loop;
  -- tâches P1 non acceptées : chef d'équipe puis responsable
  for rec in
    select w.id, w.number, w.title, v.published_at from public.work_order_assignments a
    join public.work_orders w on w.id = a.work_order_id
    join public.plan_items pi on pi.id = a.plan_item_id join public.plan_versions v on v.plan_id = pi.plan_id and v.superseded_at is null
    where w.priority = 'P1' and a.ack_status in ('non_consulte','consulte') and w.status = 'diffuse'
      and v.published_at < now() - make_interval(hours => h_urgent::int)
  loop
    perform app.notify_perm('work_orders.supervise', 'tache_non_prise', 'haute', rec.number || ' urgent non pris en charge', rec.title,
      'work_orders', rec.id, '/ot/' || rec.id, 'esc1:' || rec.id);
    if rec.published_at < now() - make_interval(hours => h_escalate::int) then
      perform app.notify_perm('work_orders.close', 'tache_non_prise', 'critique', 'ESCALADE : ' || rec.number || ' urgent non pris en charge', rec.title,
        'work_orders', rec.id, '/ot/' || rec.id, 'esc2:' || rec.id);
    end if;
    n := n + 1;
  end loop;
  -- stock bas
  for rec in select * from public.v_stock_available where reorder_point is not null and on_hand <= reorder_point loop
    perform app.notify_perm('inventory.move', 'stock_bas', case when rec.is_critical then 'haute' else 'normal' end,
      'Stock bas : ' || rec.code, rec.name || ' — ' || rec.on_hand || ' ' || rec.unit, 'inventory_items', rec.item_id, '/magasin', 'stock:' || rec.item_id || ':' || current_date);
    n := n + 1;
  end loop;
  return n;
end $$;

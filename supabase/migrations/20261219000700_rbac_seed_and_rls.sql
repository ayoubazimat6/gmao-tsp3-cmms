-- =============================================================================
-- GMAO TSP3 — 0700 : rôles et permissions par défaut + politiques RLS
-- Le frontend n'est jamais une frontière de sécurité : tout est appliqué ici.
-- =============================================================================

insert into public.roles(code, label, sort, description) values
 ('super_admin',   'Super Admin', 1, 'Configuration technique, rôles, paramètres globaux, accès'),
 ('admin_gmao',    'Administrateur GMAO', 2, 'Référentiels, utilisateurs, équipes, équipements, imports'),
 ('responsable',   'Responsable Maintenance', 3, 'Supervision, validation, arbitrage, indicateurs, clôture'),
 ('planificateur', 'Planificateur', 4, 'Préparation des plans, affectation, conflits, diffusion'),
 ('chef_equipe',   'Chef d''équipe', 5, 'Répartition de l''équipe, suivi, validation de premier niveau'),
 ('technicien',    'Technicien', 6, 'Tâches assignées, prise en charge, exécution, compte rendu'),
 ('magasinier',    'Magasinier', 7, 'Référentiel PDR, mouvements, réception, réservation'),
 ('lecteur',       'Lecteur / Auditeur', 8, 'Lecture des données autorisées et des historiques');

insert into public.permissions(code, module, action, label) values
 ('equipment.read','equipment','read','Consulter les équipements'),
 ('equipment.create','equipment','create','Créer un équipement'),
 ('equipment.update','equipment','update','Modifier un équipement et ses relations'),
 ('equipment.archive','equipment','archive','Archiver / déclasser un équipement'),
 ('equipment.delete','equipment','delete','Suppression physique contrôlée'),
 ('equipment.assign_archived','equipment','administer','Affecter un équipement archivé à un travail'),
 ('locations.manage','locations','update','Gérer la hiérarchie de localisation'),
 ('work_requests.read_all','work_requests','read','Consulter toutes les DI'),
 ('work_requests.create','work_requests','create','Créer une DI'),
 ('work_requests.process','work_requests','validate','Analyser / accepter / rejeter / transformer une DI'),
 ('work_orders.read_all','work_orders','read','Consulter tous les OT'),
 ('work_orders.create','work_orders','create','Créer un OT'),
 ('work_orders.update','work_orders','update','Préparer / modifier un OT'),
 ('work_orders.validate','work_orders','validate','Valider un OT'),
 ('work_orders.cancel','work_orders','archive','Annuler un OT'),
 ('work_orders.supervise','work_orders','validate','Superviser l''exécution (débloquer, suivre)'),
 ('work_orders.close','work_orders','close','Vérifier et clôturer un OT'),
 ('work_orders.export','work_orders','export','Exporter les OT'),
 ('planning.read','planning','read','Consulter les plans'),
 ('planning.edit','planning','update','Préparer les plans et affectations'),
 ('planning.validate','planning','validate','Valider un plan'),
 ('planning.publish','planning','validate','Diffuser un plan'),
 ('planning.publish_with_warnings','planning','validate','Diffuser malgré des avertissements'),
 ('loto.validate','loto','validate','Valider une consignation / un permis'),
 ('inventory.read','inventory','read','Consulter le magasin'),
 ('inventory.manage','inventory','update','Gérer le référentiel PDR'),
 ('inventory.move','inventory','update','Saisir des mouvements et réservations'),
 ('pm.read','pm','read','Consulter la maintenance préventive'),
 ('pm.manage','pm','update','Gérer les plans PM'),
 ('calibration.read','calibration','read','Consulter les calibrations'),
 ('calibration.manage','calibration','update','Saisir / modifier les calibrations'),
 ('shutdowns.read','shutdowns','read','Consulter les arrêts'),
 ('shutdowns.manage','shutdowns','update','Gérer les arrêts'),
 ('teams.read','teams','read','Consulter équipes, personnel et habilitations'),
 ('teams.manage','teams','update','Gérer équipes, personnel, compétences, habilitations'),
 ('users.manage','users','administer','Gérer les comptes et leurs rôles'),
 ('roles.manage','users','administer','Modifier la matrice rôles / permissions'),
 ('settings.manage','settings','administer','Paramètres globaux'),
 ('audit.read','audit','read','Consulter le journal d''audit'),
 ('imports.run','imports','import','Lancer des imports'),
 ('reports.read','reports','read','Consulter les rapports et KPI'),
 ('backup.export','backup','export','Export complet de sauvegarde');

-- Matrice par défaut (modifiable par roles.manage) -----------------------------
insert into public.role_permissions(role_code, permission_code)
select 'super_admin', code from public.permissions;

insert into public.role_permissions(role_code, permission_code)
select 'admin_gmao', code from public.permissions where code not in ('roles.manage','settings.manage','equipment.delete');

insert into public.role_permissions(role_code, permission_code)
select 'responsable', unnest(array[
 'equipment.read','equipment.create','equipment.update','equipment.archive','locations.manage',
 'work_requests.read_all','work_requests.create','work_requests.process',
 'work_orders.read_all','work_orders.create','work_orders.update','work_orders.validate','work_orders.cancel',
 'work_orders.supervise','work_orders.close','work_orders.export',
 'planning.read','planning.edit','planning.validate','planning.publish','planning.publish_with_warnings',
 'loto.validate','inventory.read','pm.read','pm.manage','calibration.read','calibration.manage',
 'shutdowns.read','shutdowns.manage','teams.read','teams.manage','audit.read','reports.read','backup.export']);

insert into public.role_permissions(role_code, permission_code)
select 'planificateur', unnest(array[
 'equipment.read','equipment.create','equipment.update',
 'work_requests.read_all','work_requests.create','work_requests.process',
 'work_orders.read_all','work_orders.create','work_orders.update','work_orders.validate','work_orders.export',
 'planning.read','planning.edit','planning.publish','planning.publish_with_warnings',
 'inventory.read','pm.read','pm.manage','calibration.read','shutdowns.read','shutdowns.manage','teams.read','reports.read']);

insert into public.role_permissions(role_code, permission_code)
select 'chef_equipe', unnest(array[
 'equipment.read','work_requests.read_all','work_requests.create',
 'work_orders.read_all','work_orders.supervise','work_orders.close',
 'planning.read','inventory.read','pm.read','calibration.read','shutdowns.read','teams.read','reports.read']);

insert into public.role_permissions(role_code, permission_code)
select 'technicien', unnest(array['equipment.read','work_requests.create','inventory.read','pm.read','calibration.read']);

insert into public.role_permissions(role_code, permission_code)
select 'magasinier', unnest(array['equipment.read','work_requests.create','work_orders.read_all',
 'inventory.read','inventory.manage','inventory.move','reports.read']);

insert into public.role_permissions(role_code, permission_code)
select 'lecteur', unnest(array['equipment.read','work_requests.read_all','work_orders.read_all','planning.read',
 'inventory.read','pm.read','calibration.read','shutdowns.read','teams.read','audit.read','reports.read']);

-- Seul un super admin peut attribuer le rôle super_admin
create or replace function app.guard_user_roles() returns trigger language plpgsql security definer set search_path = public, app as $$
begin
  if (tg_op <> 'DELETE' and new.role_code = 'super_admin' or tg_op = 'DELETE' and old.role_code = 'super_admin')
     and auth.uid() is not null and not app.has_role('super_admin') then
    raise exception 'Seul un Super Admin peut gérer ce rôle' using errcode = 'insufficient_privilege';
  end if;
  if tg_op <> 'DELETE' then new.granted_by := coalesce(new.granted_by, auth.uid()); return new; end if;
  return old;
end $$;
create trigger trg_user_roles_guard before insert or update or delete on public.user_roles for each row execute function app.guard_user_roles();

-- ---------------------------------------------------------------------------
-- Visibilité des OT (droits + périmètre d'équipe optionnel)
-- ---------------------------------------------------------------------------
create or replace function app.can_read_wo(p_wo uuid) returns boolean
language sql stable security definer set search_path = public, app as $$
  select
    exists (  -- droit global sans restriction de périmètre
      select 1 from public.user_roles ur join public.profiles p on p.id = ur.user_id and p.is_active
      join public.role_permissions rp on rp.role_code = ur.role_code and rp.permission_code = 'work_orders.read_all'
      where ur.user_id = auth.uid() and ur.scope_team_id is null)
    or exists (  -- droit restreint à une équipe
      select 1 from public.user_roles ur join public.profiles p on p.id = ur.user_id and p.is_active
      join public.role_permissions rp on rp.role_code = ur.role_code and rp.permission_code = 'work_orders.read_all'
      join public.work_orders w on w.id = p_wo
      where ur.user_id = auth.uid() and ur.scope_team_id is not null
        and (w.team_id = ur.scope_team_id
             or exists (select 1 from public.work_order_assignments a left join public.staff s on s.id = a.staff_id
                        where a.work_order_id = w.id and (a.team_id = ur.scope_team_id or s.team_id = ur.scope_team_id))))
    or app.is_wo_assignee(p_wo)
    or exists (select 1 from public.work_orders w where w.id = p_wo and (w.requested_by = auth.uid() or w.created_by = auth.uid()) and app.is_active_user());
$$;

-- ---------------------------------------------------------------------------
-- Activation RLS sur toutes les tables exposées
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Raccourcis
-- (a) lecture pour tout utilisateur actif
do $$
declare t text;
begin
  foreach t in array array['sites','locations','equipment','equipment_aliases','equipment_relations','teams','skills',
                           'task_templates','task_template_operations','roles','permissions','role_permissions','app_settings',
                           'stock_locations'] loop
    execute format('create policy %I on public.%I for select to authenticated using (app.is_active_user())', t || '_read', t);
  end loop;
end $$;

-- Profils
create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or app.has_perm('users.manage'));
create policy profiles_admin on public.profiles for update to authenticated using (app.has_perm('users.manage')) with check (app.has_perm('users.manage'));
create policy profiles_self on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and is_active);

create policy user_roles_read on public.user_roles for select to authenticated using (user_id = auth.uid() or app.has_perm('users.manage'));
create policy user_roles_write on public.user_roles for all to authenticated using (app.has_perm('users.manage')) with check (app.has_perm('users.manage'));
create policy role_perm_write on public.role_permissions for all to authenticated using (app.has_perm('roles.manage')) with check (app.has_perm('roles.manage'));
create policy settings_write on public.app_settings for all to authenticated using (app.has_perm('settings.manage')) with check (app.has_perm('settings.manage'));
create policy audit_read on public.audit_logs for select to authenticated using (app.has_perm('audit.read'));

-- Référentiels
create policy sites_write on public.sites for all to authenticated using (app.has_perm('locations.manage')) with check (app.has_perm('locations.manage'));
create policy locations_write on public.locations for all to authenticated using (app.has_perm('locations.manage')) with check (app.has_perm('locations.manage'));
create policy equipment_insert on public.equipment for insert to authenticated with check (app.has_perm('equipment.create'));
create policy equipment_update on public.equipment for update to authenticated using (app.has_perm('equipment.update')) with check (app.has_perm('equipment.update'));
-- pas de policy DELETE : la suppression physique passe par delete_equipment_physically
create policy eq_alias_write on public.equipment_aliases for all to authenticated using (app.has_perm('equipment.update')) with check (app.has_perm('equipment.update'));
create policy eq_rel_write on public.equipment_relations for all to authenticated using (app.has_perm('equipment.update')) with check (app.has_perm('equipment.update'));

create policy teams_write on public.teams for all to authenticated using (app.has_perm('teams.manage')) with check (app.has_perm('teams.manage'));
create policy skills_write on public.skills for all to authenticated using (app.has_perm('teams.manage')) with check (app.has_perm('teams.manage'));
create policy staff_read on public.staff for select to authenticated using (app.is_active_user());
create policy staff_write on public.staff for all to authenticated using (app.has_perm('teams.manage')) with check (app.has_perm('teams.manage'));
do $$
declare t text;
begin
  foreach t in array array['staff_skills','certifications','staff_unavailability','staff_team_history'] loop
    execute format('create policy %I on public.%I for select to authenticated using (app.has_perm(''teams.read'') or staff_id = app.my_staff_id())', t || '_read', t);
    execute format('create policy %I on public.%I for all to authenticated using (app.has_perm(''teams.manage'')) with check (app.has_perm(''teams.manage''))', t || '_write', t);
  end loop;
end $$;

create policy tt_write on public.task_templates for all to authenticated using (app.has_perm('work_orders.update')) with check (app.has_perm('work_orders.update'));
create policy tto_write on public.task_template_operations for all to authenticated using (app.has_perm('work_orders.update')) with check (app.has_perm('work_orders.update'));

-- DI
create policy wr_read on public.work_requests for select to authenticated
  using (app.has_perm('work_requests.read_all') or (requested_by = auth.uid() and app.is_active_user()));
create policy wr_insert on public.work_requests for insert to authenticated
  with check (app.has_perm('work_requests.create') and requested_by = auth.uid() and status = 'nouvelle');
create policy wr_update on public.work_requests for update to authenticated
  using (app.has_perm('work_requests.process')) with check (app.has_perm('work_requests.process'));

-- OT et tables filles
create policy wo_read on public.work_orders for select to authenticated using (app.can_read_wo(id));
create policy wo_insert on public.work_orders for insert to authenticated with check (app.has_perm('work_orders.create'));
create policy wo_update on public.work_orders for update to authenticated using (app.has_perm('work_orders.update')) with check (app.has_perm('work_orders.update'));
do $$
declare t text;
begin
  foreach t in array array['work_order_operations','work_order_equipment','work_order_required_skills','work_order_parts',
                           'work_order_events','work_order_reports','work_order_assignments','stock_reservations'] loop
    execute format('create policy %I on public.%I for select to authenticated using (app.can_read_wo(work_order_id) or (%L = ''stock_reservations'' and app.has_perm(''inventory.read'')))', t || '_read', t, t);
  end loop;
  foreach t in array array['work_order_operations','work_order_equipment','work_order_required_skills','work_order_parts'] loop
    execute format('create policy %I on public.%I for all to authenticated using (app.has_perm(''work_orders.update'')) with check (app.has_perm(''work_orders.update''))', t || '_write', t);
  end loop;
end $$;
create policy woa_write on public.work_order_assignments for all to authenticated
  using (app.has_perm('planning.edit') or app.has_perm('work_orders.update'))
  with check (app.has_perm('planning.edit') or app.has_perm('work_orders.update'));
create policy resv_write on public.stock_reservations for all to authenticated
  using (app.has_perm('inventory.move') or app.has_perm('work_orders.update'))
  with check (app.has_perm('inventory.move') or app.has_perm('work_orders.update'));
-- work_order_events et work_order_reports : écriture uniquement via fonctions contrôlées

-- Planning
create policy plans_read on public.weekly_plans for select to authenticated using (
  app.has_perm('planning.read') or exists (
    select 1 from public.plan_versions v join public.plan_recipients r on r.plan_version_id = v.id
    where v.plan_id = weekly_plans.id and r.staff_id = app.my_staff_id()));
create policy plans_insert on public.weekly_plans for insert to authenticated with check (app.has_perm('planning.edit') and status = 'brouillon');
create policy plans_update on public.weekly_plans for update to authenticated using (app.has_perm('planning.edit')) with check (app.has_perm('planning.edit'));
create policy plan_items_read on public.plan_items for select to authenticated using (
  app.has_perm('planning.read') or (app.is_wo_assignee(work_order_id) and exists (select 1 from public.work_order_assignments a where a.plan_item_id = plan_items.id)));
create policy plan_items_write on public.plan_items for all to authenticated using (app.has_perm('planning.edit')) with check (app.has_perm('planning.edit'));
create policy plan_versions_read on public.plan_versions for select to authenticated using (
  app.has_perm('planning.read') or exists (select 1 from public.plan_recipients r where r.plan_version_id = plan_versions.id and r.staff_id = app.my_staff_id()));
create policy plan_recipients_read on public.plan_recipients for select to authenticated using (app.has_perm('planning.read') or staff_id = app.my_staff_id());
create policy routine_read on public.routine_blocks for select to authenticated using (app.has_perm('planning.read'));
create policy routine_write on public.routine_blocks for all to authenticated using (app.has_perm('planning.edit')) with check (app.has_perm('planning.edit'));

-- Notifications
create policy notif_read on public.notifications for select to authenticated using (recipient_id = auth.uid());
create policy notif_update on public.notifications for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
create policy notif_pref on public.notification_preferences for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Magasin
create policy items_read on public.inventory_items for select to authenticated using (app.has_perm('inventory.read'));
create policy items_write on public.inventory_items for all to authenticated using (app.has_perm('inventory.manage')) with check (app.has_perm('inventory.manage'));
create policy item_eq_read on public.inventory_item_equipment for select to authenticated using (app.has_perm('inventory.read'));
create policy item_eq_write on public.inventory_item_equipment for all to authenticated using (app.has_perm('inventory.manage')) with check (app.has_perm('inventory.manage'));
create policy stockloc_write on public.stock_locations for all to authenticated using (app.has_perm('inventory.manage')) with check (app.has_perm('inventory.manage'));
create policy moves_read on public.stock_movements for select to authenticated using (app.has_perm('inventory.read'));
-- stock_movements : insertion uniquement via record_stock_movement / submit_report

-- PM / calibration / arrêts / historique
create policy pm_read on public.pm_plans for select to authenticated using (app.has_perm('pm.read'));
create policy pm_write on public.pm_plans for all to authenticated using (app.has_perm('pm.manage')) with check (app.has_perm('pm.manage'));
create policy pmt_read on public.pm_tasks for select to authenticated using (app.has_perm('pm.read'));
create policy pmt_write on public.pm_tasks for all to authenticated using (app.has_perm('pm.manage')) with check (app.has_perm('pm.manage'));
create policy pms_read on public.pm_schedules for select to authenticated using (app.has_perm('pm.read'));
create policy pms_write on public.pm_schedules for all to authenticated using (app.has_perm('pm.manage')) with check (app.has_perm('pm.manage'));
create policy cal_read on public.calibration_records for select to authenticated using (app.has_perm('calibration.read'));
create policy cal_write on public.calibration_records for all to authenticated using (app.has_perm('calibration.manage')) with check (app.has_perm('calibration.manage'));
create policy sc_read on public.shutdown_campaigns for select to authenticated using (app.has_perm('shutdowns.read'));
create policy sc_write on public.shutdown_campaigns for all to authenticated using (app.has_perm('shutdowns.manage')) with check (app.has_perm('shutdowns.manage'));
create policy swi_read on public.shutdown_work_items for select to authenticated using (app.has_perm('shutdowns.read'));
create policy swi_write on public.shutdown_work_items for all to authenticated using (app.has_perm('shutdowns.manage')) with check (app.has_perm('shutdowns.manage'));
create policy hist_read on public.maintenance_history for select to authenticated using (app.has_perm('equipment.read'));

-- Imports
create policy imports_all on public.imports for all to authenticated using (app.has_perm('imports.run')) with check (app.has_perm('imports.run'));
create policy import_rows_all on public.import_rows for all to authenticated using (app.has_perm('imports.run')) with check (app.has_perm('imports.run'));
create policy import_issues_all on public.import_issues for all to authenticated using (app.has_perm('imports.run')) with check (app.has_perm('imports.run'));

-- Pièces jointes
create or replace function app.can_read_entity(p_entity text, p_id uuid) returns boolean
language sql stable security definer set search_path = public, app as $$
  select case p_entity
    when 'work_orders' then app.can_read_wo(p_id)
    when 'work_requests' then exists (select 1 from public.work_requests r where r.id = p_id and (r.requested_by = auth.uid() or app.has_perm('work_requests.read_all')))
    when 'calibration_records' then app.has_perm('calibration.read')
    when 'inventory_items' then app.has_perm('inventory.read')
    when 'shutdown_campaigns' then app.has_perm('shutdowns.read')
    else app.has_perm('equipment.read') end;
$$;
create policy att_read on public.attachments for select to authenticated using (app.can_read_entity(entity, entity_id));
create policy att_insert on public.attachments for insert to authenticated
  with check (app.is_active_user() and uploaded_by = auth.uid() and app.can_read_entity(entity, entity_id) and path like auth.uid()::text || '/%');
create policy att_archive on public.attachments for update to authenticated using (uploaded_by = auth.uid() or app.has_perm('work_orders.update'));

create policy storage_att_read on storage.objects for select to authenticated using (
  bucket_id = 'attachments' and exists (select 1 from public.attachments a where a.path = storage.objects.name and app.can_read_entity(a.entity, a.entity_id)));
create policy storage_att_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'attachments' and app.is_active_user() and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Fonctions : contrôle d'accès aux RPC qui exposent des détails
-- ---------------------------------------------------------------------------
create or replace function app.require(p_ok boolean) returns void language plpgsql as $$
begin if not coalesce(p_ok, false) then raise exception 'Permission refusée' using errcode = 'insufficient_privilege'; end if; end $$;

-- Les RPC publiques ne sont pas exécutables par les visiteurs anonymes
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
revoke all on all tables in schema public from anon;

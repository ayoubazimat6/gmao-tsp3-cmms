-- Jeu d'essai FICTIF pour les tests (aucune donnée réelle TSP3)
create extension if not exists pgtap with schema extensions;

create or replace function pg_temp.mk_user(p_email text, p_role text, p_team uuid default null) returns uuid language plpgsql as $$
declare v uuid := gen_random_uuid();
begin
  insert into auth.users(id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', p_email, '', now(), '{}', jsonb_build_object('full_name', p_email), now(), now());
  if p_role is not null then insert into public.user_roles(user_id, role_code, scope_team_id) values (v, p_role, p_team); end if;
  return v;
end $$;

create or replace function pg_temp.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function pg_temp.logout() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Données de base
insert into public.sites(id, code, name) values ('10000000-0000-0000-0000-000000000001', 'DEMO', 'Site de démonstration');
insert into public.locations(id, site_id, level, code, name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'zone', 'Z1', 'Zone 1'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'sous_zone', 'Z1-A', 'Sous-zone 1A');
update public.locations set parent_id = '20000000-0000-0000-0000-000000000001' where id = '20000000-0000-0000-0000-000000000002';
insert into public.teams(id, code, name, kind) values
  ('30000000-0000-0000-0000-000000000001', 'EQA', 'Équipe A', 'shift'),
  ('30000000-0000-0000-0000-000000000002', 'EQB', 'Équipe B', 'shift');
insert into public.equipment(id, site_id, location_id, tag, name_fr, equipment_class, family_code, criticality) values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'X_BC_1', 'Convoyeur à bande démo 1', 'equipement', 'BC', 'B'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'X_PM_2', 'Pompe démo 2', 'equipement', 'PM', 'B');
insert into public.skills(id, code, name, requires_certification) values ('50000000-0000-0000-0000-000000000001', 'HAB_ELEC', 'Habilitation électrique (démo)', true);
insert into public.inventory_items(id, code, name, unit, reorder_point) values ('60000000-0000-0000-0000-000000000001', 'DEMO-001', 'Fusible démo', 'pcs', 2);
insert into public.stock_movements(item_id, move_type, quantity, reason) values ('60000000-0000-0000-0000-000000000001', 'reception', 10, 'Stock initial démo');

create temp table ids(k text primary key, v uuid);
insert into ids values
  ('admin',   pg_temp.mk_user('admin@demo.local', 'admin_gmao')),
  ('resp',    pg_temp.mk_user('resp@demo.local', 'responsable')),
  ('plan',    pg_temp.mk_user('plan@demo.local', 'planificateur')),
  ('chefB',   pg_temp.mk_user('chefb@demo.local', 'chef_equipe', '30000000-0000-0000-0000-000000000002')),
  ('tech1',   pg_temp.mk_user('tech1@demo.local', 'technicien')),
  ('tech2',   pg_temp.mk_user('tech2@demo.local', 'technicien')),
  ('mag',     pg_temp.mk_user('mag@demo.local', 'magasinier')),
  ('lect',    pg_temp.mk_user('lect@demo.local', 'lecteur'));
insert into public.staff(id, full_name, team_id, shift_group, profile_id) values
  ('70000000-0000-0000-0000-000000000001', 'Technicien Un', '30000000-0000-0000-0000-000000000001', 'Normal', (select v from ids where k='tech1')),
  ('70000000-0000-0000-0000-000000000002', 'Technicien Deux', '30000000-0000-0000-0000-000000000002', 'Normal', (select v from ids where k='tech2'));
grant select on ids to authenticated;

-- Fabrique d'OT complet (prêt à diffuser)
create or replace function pg_temp.mk_ready_wo(p_title text default 'Remplacer le fusible F2 du coffret local X_BC_1') returns uuid language plpgsql as $$
declare v uuid;
begin
  insert into public.work_orders(title, wo_type, specialty, estimated_duration_h, required_people, acceptance_criteria, prerequisites, tools)
  values (p_title, 'correctif', 'Électricité', 2, 1, 'Moteur redémarre, courant dans la plage plaque, aucune alarme', 'Aucun', 'Multimètre')
  returning id into v;
  insert into public.work_order_equipment values (v, '40000000-0000-0000-0000-000000000001', true);
  insert into public.work_order_operations(work_order_id, seq, description) values
    (v, 1, 'Mesurer la tension aval du fusible F2 au coffret local'),
    (v, 2, 'Remplacer le fusible F2 par un calibre identique');
  return v;
end $$;

-- =============================================================================
-- Jeu de démonstration LOCAL — 100 % FICTIF (aucune donnée industrielle réelle).
-- Appliqué uniquement par `supabase db reset` en local ; jamais poussé en production
-- (`supabase db push` n'exécute pas ce fichier). Comptes de démonstration à mot de passe
-- connu : NE JAMAIS les créer sur un projet de production.
-- =============================================================================
insert into public.sites(id, code, name) values ('00000000-0000-4000-8000-000000000001', 'DEMO', 'Usine de démonstration');

insert into public.locations(id, site_id, parent_id, level, code, name) values
 ('00000000-0000-4000-8001-000000000001', '00000000-0000-4000-8000-000000000001', null, 'zone', 'ZA', 'Zone A — Broyage'),
 ('00000000-0000-4000-8001-000000000002', '00000000-0000-4000-8000-000000000001', null, 'zone', 'ZB', 'Zone B — Séchage'),
 ('00000000-0000-4000-8001-000000000003', '00000000-0000-4000-8000-000000000001', null, 'zone', 'UT', 'Utilités');
insert into public.locations(id, site_id, parent_id, level, code, name) values
 ('00000000-0000-4000-8001-000000000011', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000001', 'sous_zone', 'ZA-CV', 'Convoyeurs A'),
 ('00000000-0000-4000-8001-000000000012', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000001', 'sous_zone', 'ZA-SE', 'Salle électrique A'),
 ('00000000-0000-4000-8001-000000000021', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000002', 'sous_zone', 'ZB-SC', 'Sécheur B'),
 ('00000000-0000-4000-8001-000000000031', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000003', 'sous_zone', 'UT-AC', 'Air comprimé');

insert into public.equipment(site_id, location_id, tag, tag_original, name_fr, equipment_class, family_code, criticality, criticality_source, specialty, source_system) values
 ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000011', 'DEMO_CV_01', 'DEMO_CV_01', 'Convoyeur à bande démo 01', 'equipement', 'CV', 'B', 'valide', 'Électricité', 'demo'),
 ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000011', 'DEMO_CV_02', 'DEMO_CV_02', 'Convoyeur à bande démo 02', 'equipement', 'CV', 'B', 'valide', 'Électricité', 'demo'),
 ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000011', 'DEMO_PM_01', 'DEMO_PM_01', 'Pompe démo 01', 'equipement', 'PM', 'A', 'valide', 'Électricité', 'demo'),
 ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000012', 'DEMO_MCC_A', 'DEMO_MCC_A', 'Tableau MCC démo A', 'equipement', 'MCC', 'A', 'valide', 'Électricité', 'demo'),
 ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000021', 'DEMO_SC_01', 'DEMO_SC_01', 'Sécheur rotatif démo', 'equipement', 'SC', 'A', 'valide', 'Électricité', 'demo'),
 ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000021', 'DEMO_TT_101', 'DEMO_TT_101', 'Transmetteur de température démo 101', 'instrument', 'TT', 'B', 'valide', 'Instrumentation', 'demo'),
 ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000021', 'DEMO_PT_102', 'DEMO_PT_102', 'Transmetteur de pression démo 102', 'instrument', 'PT', 'B', 'valide', 'Instrumentation', 'demo'),
 ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8001-000000000031', 'DEMO_AC_01', 'DEMO_AC_01', 'Compresseur d''air démo 01', 'equipement', 'AC', 'A', 'valide', 'Électricité', 'demo'),
 ('00000000-0000-4000-8000-000000000001', null, 'DEMO_XX_99', 'demo-xx-99 ', 'Équipement démo non localisé', 'equipement', null, null, null, null, 'demo');

insert into public.teams(id, code, name, kind) values
 ('00000000-0000-4000-8002-000000000001', 'NORM', 'Équipe normale (démo)', 'normal'),
 ('00000000-0000-4000-8002-000000000002', 'SH1', 'Shift 1 (démo)', 'shift');

insert into public.skills(code, name, requires_certification) values ('HAB_BT', 'Habilitation électrique BT (démo)', true), ('INSTRU', 'Instrumentation (démo)', false);

insert into public.inventory_items(id, code, name, unit, reorder_point, is_critical) values
 ('00000000-0000-4000-8003-000000000001', 'DEMO-FUS-10', 'Fusible démo 10 A', 'pcs', 5, false),
 ('00000000-0000-4000-8003-000000000002', 'DEMO-CTR-01', 'Contacteur démo 18 A', 'pcs', 1, true);
insert into public.stock_movements(item_id, move_type, quantity, reason, reference) values
 ('00000000-0000-4000-8003-000000000001', 'reception', 20, 'Stock initial (démo)', 'DEMO-BL-1'),
 ('00000000-0000-4000-8003-000000000002', 'reception', 2, 'Stock initial (démo)', 'DEMO-BL-1');

insert into public.task_templates(code, title, wo_type, specialty, equipment_family, estimated_duration_h, required_people, acceptance_criteria, prerequisites, tools, content_status) values
 ('DEMO-T1', 'Resserrer les bornes puissance du départ moteur convoyeur', 'preventif', 'Électricité', 'CV', 1, 1, 'Couple de serrage conforme à la notice ; aucun échauffement', 'Consignation du départ (procédure du site)', 'Clé dynamométrique', 'a_valider');
insert into public.task_template_operations(template_id, seq, description) select id, 1, 'Mesurer l''absence de tension au départ moteur côté MCC' from public.task_templates where code = 'DEMO-T1';
insert into public.task_template_operations(template_id, seq, description) select id, 2, 'Resserrer les bornes puissance au couple indiqué sur la notice' from public.task_templates where code = 'DEMO-T1';

-- Comptes de démonstration (mot de passe local : Demo-Gmao-2026)
do $$
declare r record; v uuid;
begin
  for r in select * from (values
    ('admin@demo.local', 'Admin Démo', 'admin_gmao'),
    ('responsable@demo.local', 'Responsable Démo', 'responsable'),
    ('planificateur@demo.local', 'Planificateur Démo', 'planificateur'),
    ('chef@demo.local', 'Chef d''équipe Démo', 'chef_equipe'),
    ('tech1@demo.local', 'Technicien Démo 1', 'technicien'),
    ('tech2@demo.local', 'Technicien Démo 2', 'technicien'),
    ('magasin@demo.local', 'Magasinier Démo', 'magasinier'),
    ('lecteur@demo.local', 'Auditeur Démo', 'lecteur')) as t(email, name, role)
  loop
    v := gen_random_uuid();
    insert into auth.users(id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values (v, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', r.email, crypt('Demo-Gmao-2026', gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', r.name), now(), now(), '', '', '', '');
    insert into auth.identities(id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
    values (gen_random_uuid(), v, v::text, jsonb_build_object('sub', v::text, 'email', r.email), 'email', now(), now(), now());
    insert into public.user_roles(user_id, role_code) values (v, r.role);
    if r.role = 'technicien' then
      insert into public.staff(full_name, team_id, shift_group, profile_id, specialty)
      values (r.name, '00000000-0000-4000-8002-000000000001', 'Normal', v, 'Électricité');
    end if;
  end loop;
end $$;
insert into public.staff(full_name, team_id, shift_group, is_executor, is_validator) values ('Validateur Démo (non exécutant)', '00000000-0000-4000-8002-000000000001', 'Normal', false, true);

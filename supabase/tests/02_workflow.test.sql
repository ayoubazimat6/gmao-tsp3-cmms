begin;
\ir fixtures.inc
select plan(33);

-- ===== B. Équipements =====
select pg_temp.login((select v from ids where k='plan'));
select lives_ok($$ insert into public.equipment(site_id, location_id, tag, name_fr) values ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002','X_FN_9','Ventilateur démo 9') $$, 'B1 création équipement avec TAG unique et localisation');
select ok(exists(select 1 from public.equipment where tag = 'X_FN_9'), 'B2 équipement retrouvé');
select throws_ok($$ insert into public.equipment(site_id, tag) values ('10000000-0000-0000-0000-000000000001','x-fn-9') $$, '23505', null, 'B3 TAG existant (après normalisation) refusé');
select is((select match from public.find_equipment_duplicates('X_FN_9') limit 1), 'tag_identique', 'B3 doublon exact détecté');
select ok(exists(select 1 from public.find_equipment_duplicates('X_FN_99', 'Ventilateur démo 9') where match = 'ressemblance'), 'B4 doublon probable proposé (sans fusion)');
select pg_temp.logout();
-- cycle
select throws_ok($$ update public.locations set parent_id = '20000000-0000-0000-0000-000000000002' where id = '20000000-0000-0000-0000-000000000001' $$, '23514', null, 'B7 hiérarchie circulaire bloquée');

-- ===== C. Qualité des tâches =====
select pg_temp.login((select v from ids where k='plan'));
create temp table w(k text primary key, id uuid);
grant all on w to authenticated;
insert into w values ('vague', (select id from (select pg_temp.mk_ready_wo('Vérifier équipement') as id) x));
update public.work_order_operations set description = 'vérifier' where work_order_id = (select id from w where k='vague') and seq = 1;
select ok(not (public.wo_readiness((select id from w where k='vague'))->>'ready')::boolean, 'C1 tâche vague non prête');
select ok((public.wo_readiness((select id from w where k='vague'))->'blocking')::text like '%title_vague%', 'C1 titre vague signalé');
insert into w values ('ok', pg_temp.mk_ready_wo());
select ok((public.wo_readiness((select id from w where k='ok'))->>'ready')::boolean, 'C2 tâche documentée passe le contrôle');
insert into public.work_orders(title, wo_type, specialty, estimated_duration_h, acceptance_criteria) values ('Remplacer le presse-étoupe du moteur démo', 'correctif', 'Électricité', 1, 'Étanchéité vérifiée') returning id as noeq \gset
insert into public.work_order_operations(work_order_id, seq, description) values (:'noeq', 1, 'Démonter et remplacer le presse-étoupe M20 côté bornier');
select ok((public.wo_readiness(:'noeq')->'blocking')::text like '%no_equipment%', 'C3 équipement manquant bloquant pour un correctif');
update public.work_orders set loto_required = true, loto_status = 'a_preparer' where id = (select id from w where k='ok');
select ok((public.wo_readiness((select id from w where k='ok'))->'blocking')::text like '%loto_not_validated%', 'C4 LOTO non validé bloque');
update public.work_orders set loto_required = false, loto_status = 'non_requis' where id = (select id from w where k='ok');
-- C5 modèle copié
insert into public.task_templates(id, title, wo_type, specialty, estimated_duration_h, acceptance_criteria) values ('80000000-0000-0000-0000-000000000001', 'Contrôler le serrage des bornes du départ moteur', 'preventif', 'Électricité', 1, 'Couple conforme à la notice');
insert into public.task_template_operations(template_id, seq, description) values ('80000000-0000-0000-0000-000000000001', 1, 'Resserrer les bornes puissance au couple de la notice');
insert into w values ('tpl', public.create_wo_from_template('80000000-0000-0000-0000-000000000001', array['40000000-0000-0000-0000-000000000002'::uuid]));
update public.task_template_operations set description = 'Texte modifié du modèle' where template_id = '80000000-0000-0000-0000-000000000001';
select is((select description from public.work_order_operations where work_order_id = (select id from w where k='tpl')), 'Resserrer les bornes puissance au couple de la notice', 'C5 la modification d''un modèle n''altère pas l''OT');
select throws_ok($$ update public.work_orders set status = 'cloture' where id = (select id from w where k='ok') $$, '42501', null, 'statut OT non modifiable hors transition');
-- archivé non affectable (B5/B6)
select pg_temp.logout();
select pg_temp.login((select v from ids where k='resp'));
select lives_ok($$ select public.archive_equipment('40000000-0000-0000-0000-000000000002', 'archive', 'Démonté (démo)') $$, 'B5 archivage avec motif');
select pg_temp.logout();
select pg_temp.login((select v from ids where k='plan'));
select is((select count(*)::int from public.work_order_equipment where equipment_id = '40000000-0000-0000-0000-000000000002'), 1, 'B5 historique de l''équipement archivé toujours visible');
select throws_ok($$ insert into public.work_order_equipment values ((select id from w where k='ok'), '40000000-0000-0000-0000-000000000002', false) $$, '23514', null, 'B6 équipement archivé non affectable');
select pg_temp.logout();
select pg_temp.login((select v from ids where k='resp'));
select throws_ok($$ select public.delete_equipment_physically('40000000-0000-0000-0000-000000000002', 'X_PM_2', 'BK-1') $$, '42501', null, 'suppression physique réservée (permission)');
select pg_temp.logout();

-- ===== D. Planning et diffusion =====
select pg_temp.login((select v from ids where k='plan'));
insert into public.weekly_plans(id, site_id, week_start) values ('90000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '2027-01-04');
insert into public.plan_items(id, plan_id, work_order_id, day_index, slot, planned_hours) values
  ('91000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000001', (select id from w where k='ok'), 0, 'NORMAL', 2);
insert into public.work_order_assignments(id, work_order_id, plan_item_id, staff_id) values
  ('92000000-0000-0000-0000-000000000001', (select id from w where k='ok'), '91000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001');
select is((public.publish_plan('90000000-0000-0000-0000-000000000001'))->>'reason', 'not_validated', 'D1 un plan brouillon ne peut pas être diffusé');
select throws_ok($$ select public.plan_set_status('90000000-0000-0000-0000-000000000001', 'valide') $$, '42501', null, 'le planificateur ne valide pas lui-même le plan');
-- plan avec tâche vague : validation refusée
insert into public.plan_items(plan_id, work_order_id, day_index, slot, planned_hours) values ('90000000-0000-0000-0000-000000000001', (select id from w where k='vague'), 1, 'NORMAL', 1) returning id as vague_item \gset
select pg_temp.logout();
select pg_temp.login((select v from ids where k='resp'));
select is((public.plan_set_status('90000000-0000-0000-0000-000000000001', 'valide'))->>'reason', 'blocking', 'C1/D un plan contenant une tâche vague ne peut pas être validé');
select pg_temp.logout();
select pg_temp.login((select v from ids where k='plan'));
delete from public.plan_items where id = :'vague_item';
select pg_temp.logout();
select pg_temp.login((select v from ids where k='resp'));
select is((public.plan_set_status('90000000-0000-0000-0000-000000000001', 'valide'))->>'ok', 'true', 'validation du plan complet');
select ok(exists(select 1 from public.pending_actions() where kind = 'plan_non_diffuse'), 'D2 plan validé non diffusé = alerte');
select pg_temp.logout();
-- technicien ne voit rien avant diffusion
select pg_temp.login((select v from ids where k='tech1'));
select is((select count(*)::int from public.work_orders), 0, 'D4 OT planifié invisible pour le technicien avant diffusion');
select pg_temp.logout();
select pg_temp.login((select v from ids where k='plan'));
select is((public.publish_plan('90000000-0000-0000-0000-000000000001'))->>'ok', 'true', 'D3 diffusion');
select is((select count(*)::int from public.plan_recipients r join public.plan_versions v on v.id = r.plan_version_id where v.plan_id = '90000000-0000-0000-0000-000000000001'), 1, 'D3 destinataire enregistré pour la version');
select is((select status::text from public.work_orders where id = (select id from w where k='ok')), 'diffuse', 'D3 OT diffusé');
select pg_temp.logout();
-- technicien : voit, accuse réception, demande une clarification
select pg_temp.login((select v from ids where k='tech1'));
select is((select count(*)::int from public.work_orders), 1, 'D4 technicien voit uniquement son travail diffusé');
select ok(exists(select 1 from public.notifications where type = 'plan_publie'), 'notification de diffusion reçue');
select lives_ok($$ select public.ack_assignment('92000000-0000-0000-0000-000000000001', 'clarification', 'Quel calibre de fusible ?') $$, 'D6 demande de clarification');
select lives_ok($$ select public.ack_assignment('92000000-0000-0000-0000-000000000001', 'accepte', null) $$, 'D5 accusé de réception');
select pg_temp.logout();
select is((select status::text from public.work_orders where id = (select id from w where k='ok')), 'pris_en_charge', 'D5 statut « pris en charge » historisé');
select pg_temp.login((select v from ids where k='plan'));
select ok(exists(select 1 from public.notifications where type = 'clarification'), 'D6 clarification revient au planificateur');
-- D8 rediffusion
update public.plan_items set planned_hours = 3 where id = '91000000-0000-0000-0000-000000000001';
select is((select status::text from public.weekly_plans where id = '90000000-0000-0000-0000-000000000001'), 'modifie_apres_diffusion', 'D8 modification après diffusion détectée');
select pg_temp.logout();

select * from finish();
rollback;

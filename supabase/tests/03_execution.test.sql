begin;
\ir fixtures.inc
select plan(14);

-- Plan diffusé avec un OT affecté au technicien 1
select pg_temp.login((select v from ids where k='plan'));
create temp table w as select pg_temp.mk_ready_wo() as id;
grant select on w to authenticated;
insert into public.work_order_parts(work_order_id, item_id, quantity) values ((select id from w), '60000000-0000-0000-0000-000000000001', 1);
insert into public.weekly_plans(id, site_id, week_start) values ('90000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '2027-01-11');
insert into public.plan_items(id, plan_id, work_order_id, day_index, slot, planned_hours) values ('91000000-0000-0000-0000-000000000002', '90000000-0000-0000-0000-000000000002', (select id from w), 2, 'NORMAL', 2);
insert into public.work_order_assignments(id, work_order_id, plan_item_id, staff_id) values ('92000000-0000-0000-0000-000000000002', (select id from w), '91000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-000000000001');
select pg_temp.logout();
select pg_temp.login((select v from ids where k='resp'));
select public.plan_set_status('90000000-0000-0000-0000-000000000002', 'valide');
select is((public.publish_plan('90000000-0000-0000-0000-000000000002'))->>'ok', 'true', 'plan diffusé');
select pg_temp.logout();

-- E1 démarrer / pause / reprendre
select pg_temp.login((select v from ids where k='tech1'));
select lives_ok($$ select public.ack_assignment('92000000-0000-0000-0000-000000000002', 'accepte') $$, 'prise en charge');
select lives_ok($$ select public.wo_transition((select id from w), 'en_cours') $$, 'E1 démarrage');
select throws_ok($$ select public.wo_transition((select id from w), 'en_pause', '') $$, null, 'Motif obligatoire', 'E1 pause sans motif refusée');
select lives_ok($$ select public.wo_transition((select id from w), 'en_pause', 'Attente fin de production') $$, 'E1 pause avec motif');
select lives_ok($$ select public.wo_transition((select id from w), 'en_cours', 'Reprise') $$, 'E1 reprise');
-- E4 non réalisé sans motif refusé
select throws_ok($$ select public.submit_report((select id from w), 'non_realise', null, null, null, '[]', 1, null, null, null, null) $$, null, 'Motif de non-réalisation obligatoire', 'E4 non réalisé exige un motif');
-- E2 + E5 compte rendu avec pièce consommée
select lives_ok($$ select public.submit_report((select id from w), 'realise', 'Fusible F2 remplacé', 'RAS', null,
   '[{"label":"Tension aval","unit":"V","before":"0","after":"230"}]', 1.5, 'Technicien Un', null, null, null,
   '[{"item_id":"60000000-0000-0000-0000-000000000001","quantity":1}]') $$, 'E2 compte rendu enregistré');
select pg_temp.logout();
select is((select on_hand from public.v_stock_available where item_id = '60000000-0000-0000-0000-000000000001'), 9::numeric, 'E5 stock mis à jour par un mouvement');
select is((select count(*)::int from public.stock_movements where work_order_id = (select id from w) and move_type = 'sortie_ot'), 1, 'E5 mouvement traçable lié à l''OT');
select is((select status::text from public.work_orders where id = (select id from w)), 'termine_technique', 'terminé techniquement ≠ clôturé');

-- E3 clôture selon le rôle
select pg_temp.login((select v from ids where k='tech1'));
select throws_ok($$ select public.close_work_order((select id from w), true, 'ok') $$, '42501', null, 'E3 le technicien ne clôture pas');
select pg_temp.logout();
select pg_temp.login((select v from ids where k='resp'));
select lives_ok($$ select public.close_work_order((select id from w), true, 'Vérifié sur site') $$, 'E3 le responsable clôture');
select pg_temp.logout();
select ok((select count(*) from public.work_order_events where work_order_id = (select id from w) and event_type = 'status_change') >= 5, 'historique complet des transitions');

select * from finish();
rollback;

begin;
\ir fixtures.inc
select plan(18);

-- F1. Anonyme : aucune donnée privée
set local role anon;
select throws_ok($$ select count(*) from public.equipment $$, '42501', null, 'F1 anonyme : accès refusé aux équipements');
select throws_ok($$ select count(*) from public.work_orders $$, '42501', null, 'F1 anonyme : accès refusé aux OT');
select throws_ok($$ select public.pending_actions() $$, '42501', null, 'F1 anonyme : RPC refusée');
reset role;

-- F2. Technicien : lecture des équipements mais pas d'administration
select pg_temp.login((select v from ids where k='tech1'));
select ok((select count(*) from public.equipment) = 2, 'technicien lit le référentiel');
select throws_ok($$ insert into public.equipment(site_id, tag) values ('10000000-0000-0000-0000-000000000001','X_NEW_1') $$, '42501', null, 'F2 technicien ne crée pas d''équipement');
update public.equipment set name_fr = 'piraté' where id = '40000000-0000-0000-0000-000000000001';
select pg_temp.logout();
select is((select name_fr from public.equipment where id = '40000000-0000-0000-0000-000000000001'), 'Convoyeur à bande démo 1', 'F2 technicien ne modifie pas un équipement (RLS)');
select pg_temp.login((select v from ids where k='tech1'));
delete from public.audit_logs;
select pg_temp.logout();
select ok((select count(*) from public.audit_logs) > 0, 'technicien ne supprime pas l''historique d''audit');

-- F3. Magasinier : pas de validation LOTO
select pg_temp.login((select v from ids where k='plan'));
create temp table t_wo as select pg_temp.mk_ready_wo() as id;
update public.work_orders set loto_required = true, loto_status = 'a_preparer' where id = (select id from t_wo);
select pg_temp.logout();
select pg_temp.login((select v from ids where k='mag'));
select throws_ok($$ select public.validate_loto((select id from t_wo), 'PROC-DEMO-1') $$, '42501', null, 'F3 magasinier ne valide pas un LOTO');
select pg_temp.logout();
select pg_temp.login((select v from ids where k='plan'));
select throws_ok($$ update public.work_orders set loto_status = 'valide' where id = (select id from t_wo) $$, '42501', null, 'LOTO non validable par simple mise à jour');
select pg_temp.logout();
select pg_temp.login((select v from ids where k='resp'));
select lives_ok($$ select public.validate_loto((select id from t_wo), 'PROC-DEMO-1') $$, 'responsable valide le LOTO avec une référence');
select pg_temp.logout();

-- F4. Périmètre d'équipe : chef d'équipe B ne voit pas un OT de l'équipe A
select pg_temp.login((select v from ids where k='plan'));
update public.work_orders set team_id = '30000000-0000-0000-0000-000000000001' where id = (select id from t_wo);
select pg_temp.logout();
select pg_temp.login((select v from ids where k='chefB'));
select is((select count(*)::int from public.work_orders where id = (select id from t_wo)), 0, 'F4 chef d''équipe B ne lit pas un OT de l''équipe A');
select pg_temp.logout();
select pg_temp.login((select v from ids where k='lect'));
select is((select count(*)::int from public.work_orders where id = (select id from t_wo)), 1, 'lecteur sans restriction lit l''OT');
select throws_ok($$ insert into public.work_orders(title, wo_type) values ('Test lecteur écriture interdite', 'autre') $$, '42501', null, 'lecteur ne crée pas d''OT');
select pg_temp.logout();

-- Technicien non affecté : ne voit pas l'OT
select pg_temp.login((select v from ids where k='tech2'));
select is((select count(*)::int from public.work_orders), 0, 'technicien ne voit pas les OT qui ne lui sont pas affectés');
select pg_temp.logout();

-- Rôles : un admin GMAO ne peut pas s'attribuer super_admin
select pg_temp.login((select v from ids where k='admin'));
select throws_ok($$ insert into public.user_roles(user_id, role_code) values ((select v from ids where k='admin'), 'super_admin') $$, '42501', null, 'admin GMAO ne s''attribue pas super_admin');
select pg_temp.logout();

-- Notifications : chacun ne lit que les siennes
select pg_temp.login((select v from ids where k='tech1'));
select is((select count(*)::int from public.notifications where recipient_id <> auth.uid()), 0, 'notifications strictement personnelles');
select pg_temp.logout();

-- Mode restauration : sans effet pour un utilisateur de l'API, même s'il positionne la variable
select pg_temp.login((select v from ids where k='admin'));
select set_config('app.restoring', 'on', true);
insert into public.teams(code, name) values ('T_RESTORE_TEST', 'Test');
select pg_temp.logout();
select ok(exists(select 1 from public.audit_logs where entity = 'teams' and new_values->>'code' = 'T_RESTORE_TEST'), 'mode restauration ignoré pour un utilisateur authentifié : l''audit est écrit');
select set_config('app.restoring', 'on', true);
insert into public.teams(code, name) values ('T_RESTORE_TEST2', 'Test');
select set_config('app.restoring', 'off', true);
select ok(not exists(select 1 from public.audit_logs where entity = 'teams' and new_values->>'code' = 'T_RESTORE_TEST2'), 'mode restauration (connexion directe) : pas de doublon d''audit');

select * from finish();
rollback;

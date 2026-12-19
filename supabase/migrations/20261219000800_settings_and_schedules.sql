-- =============================================================================
-- GMAO TSP3 — 0800 : paramètres par défaut (modifiables) et tâches planifiées
-- Aucune valeur industrielle n'est fixée ici : seulement des seuils de fonctionnement.
-- =============================================================================
insert into public.app_settings(key, value, description) values
 ('policy.loto_blocks_publish', 'true', 'Un LOTO requis non validé bloque la diffusion (sinon : avertissement)'),
 ('policy.critical_parts_block', 'false', 'Une pièce critique manquante bloque la planification'),
 ('alerts.unviewed_hours', '4', 'Délai (h) après diffusion avant alerte « non consulté »'),
 ('alerts.unaccepted_hours', '8', 'Délai (h) après consultation avant alerte « non accepté »'),
 ('alerts.urgent_unaccepted_hours', '1', 'Délai (h) avant escalade chef d''équipe pour une tâche P1 non prise en charge'),
 ('alerts.escalate_manager_hours', '4', 'Délai (h) avant escalade responsable pour une tâche P1 non prise en charge'),
 ('planning.normal_hours', '[8,8,8,8,8,4,0]', 'Capacité horaire normale lun→dim (08–13/14–17, samedi 08–12)'),
 ('planning.slots', '[{"code":"NORMAL","label":"Normal","time":"08h–13h / 14h–17h (sam. 08h–12h)"},{"code":"S1","label":"Poste 1","time":"06h–14h"},{"code":"S2","label":"Poste 2","time":"14h–22h"},{"code":"S3","label":"Poste 3","time":"22h–06h"}]', 'Créneaux du planning'),
 ('planning.shift_teams', '[{"group":"A","label":"Shift 1"},{"group":"B","label":"Shift 2"},{"group":"C","label":"Shift 3"},{"group":"D","label":"Shift 4"}]', 'Équipes de rotation'),
 ('planning.rotation', '{"anchor":"2026-12-01","pattern":["S1","S1","S2","S2","S3","S3","R","R"],"offsets":{"A":0,"B":2,"C":4,"D":6}}', 'Rotation 3×8 à 4 équipes (cycle 2-2-2-2) — à confirmer par le site'),
 ('planning.publish_deadline_hours_before', '48', 'Échéance de diffusion par défaut (h avant le lundi)')
on conflict (key) do nothing;

-- Escalades et alertes planifiées (pg_cron, disponible sur Supabase)
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('gmao-escalations', '*/15 * * * *', 'select app.run_escalations()');
  end if;
exception when others then
  raise notice 'pg_cron non disponible : planifier app.run_escalations() autrement (%).', sqlerrm;
end $$;

# Exploitation

## Tâches planifiées (pg_cron)

| Tâche | Fréquence | Rôle |
|---|---|---|
| `gmao-escalations` → `app.run_escalations()` | toutes les 15 min | Plan validé non diffusé à l'échéance ; tâche diffusée non consultée / non acceptée après le délai ; tâche urgente non acceptée ; retard d'exécution ; escalade au responsable. Notifications internes dédoublonnées. |

Vérifier : `select * from cron.job;` et `select * from cron.job_run_details order by start_time desc limit 20;`
Activer l'extension `pg_cron` dans Supabase (Database → Extensions) avant `supabase db push` sur un nouveau projet.

## Paramètres (`app_settings`)

| Clé | Rôle | Défaut |
|---|---|---|
| `policy.loto_blocks_publish` | Un LOTO requis non validé bloque la diffusion | `true` |
| `policy.critical_parts_block` | Pièce critique indisponible bloque (sinon avertissement) | `false` |
| `alerts.unviewed_hours`, `alerts.unaccepted_hours`, `alerts.urgent_unaccepted_hours`, `alerts.escalate_manager_hours` | Délais d'alerte (heures) : non consultée, non acceptée, urgente non acceptée, escalade | 4 / 8 / 1 / 4 |
| `planning.normal_hours` | Heures de l'équipe normale par jour (lun→dim) | `[8,8,8,8,8,4,0]` |
| `planning.slots`, `planning.shift_teams`, `planning.rotation` | Créneaux, équipes de poste, rotation | rotation 8 jours |
| `planning.publish_deadline_hours_before` | Échéance de diffusion avant le lundi 00:00 | 48 |
| `import.v7.settings` | Paramètres v7 conservés pour comparaison | — |

Modification : SQL (`update app_settings set value = … where key = …`) par un administrateur ; l'audit trace la modification.

## Notifications externes

Aucune n'est active. E-mail (SMTP Supabase), SMS ou WhatsApp ne seront ajoutés qu'avec un fournisseur choisi, configuré et autorisé explicitement, via une Edge Function et des secrets côté serveur.

## Surveillance

- Supabase → Advisors (sécurité, performance) après chaque migration.
- Logs : Supabase → Logs (API, Auth, Postgres).
- Imports : tables `imports` / `import_issues`.

## Mises à jour du schéma

1. Nouvelle migration dans `supabase/migrations/` (jamais modifier une migration déjà déployée).
2. `npm run test:db:fresh` et `npm run test:e2e` en local, CI verte.
3. `npx supabase gen types typescript --local > src/types/database.ts`.
4. `backup:export` de la production, `supabase db push` en recette, vérification, puis production.

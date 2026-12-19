# Décisions d'architecture

Format court : contexte → décision → conséquences. Une décision remplacée n'est pas effacée : elle est marquée « remplacée par ».

## D01 — Supabase (PostgreSQL, Auth, RLS, Storage, Edge Functions)
**Contexte** : base centrale multi-utilisateurs, comptes, droits fins, fichiers, coût et exploitation réduits.
**Décision** : Supabase managé ; toute la logique sensible (transitions de statut, diffusion, LOTO, stock) dans PostgreSQL (fonctions `security definer` + RLS).
**Conséquences** : le navigateur ne peut rien contourner, même avec la clé publique ; les règles métier sont testées en SQL (pgTAP).

## D02 — React + Vite + TypeScript strict
SPA statique déployable sur Vercel ; `strict` + `noUncheckedIndexedAccess` ; types de la base générés (`supabase gen types`). TanStack Query pour le cache et la revalidation.

## D03 — Droits : RBAC configurable + RLS
Rôles et permissions en tables (`roles`, `permissions`, `role_permissions`, `user_roles` avec périmètre d'équipe facultatif). `app.has_perm()` est utilisé par les politiques RLS et par les fonctions. Seul un `super_admin` peut attribuer `super_admin`. Aucun compte administrateur codé en dur : le premier administrateur est désigné par SQL (cf. guide admin).

## D04 — Statuts pilotés par le serveur
Les colonnes de statut (OT, plan, LOTO) ne changent que par les fonctions prévues (`wo_transition`, `plan_set_status`, `publish_plan`, `validate_loto`…), contrôlé par des triggers de garde. Un `UPDATE` direct du statut est refusé.

## D05 — Précision des OT et score de préparation
`wo_readiness()` (serveur) et `src/lib/readiness.ts` (affichage) appliquent les mêmes règles : opérations précises (pas de libellé vague), équipement, durée, critères d'acceptation, LOTO/permis, compétences. Un OT incomplet ne peut pas être diffusé.

## D06 — « Valider et diffuser » en une transaction
`publish_plan` : contrôle, instantané versionné, remplacement de la version précédente, destinataires, notifications, audit — tout ou rien. Une modification après diffusion fait passer le plan en « modifié après diffusion » et impose une nouvelle diffusion.

## D07 — Alertes planifiées côté serveur
`app.run_escalations()` exécutée toutes les 15 min par `pg_cron` (plan non diffusé à l'échéance, tâche non consultée / non acceptée, retard). Jamais de minuterie navigateur. Pas d'e-mail, SMS ni WhatsApp sans configuration et accord explicites.

## D08 — Archivage plutôt que suppression
Équipements, articles, équipes : `archived_at` / statut `archive`. La suppression physique d'un équipement est réservée au `super_admin` et refusée s'il a la moindre dépendance (`equipment_dependencies`).

## D09 — Audit en base
Trigger `app.audit_row` sur les tables métier + `audit_event` pour les actions fonctionnelles. Lecture réservée à `audit.read`.

## D10 — Hors ligne : cache + file d'attente idempotente
IndexedDB pour les tâches du technicien et une file d'actions ; chaque action porte un `client_op_id` (unicité en base) et la version lue ; conflit détecté si la version a changé. Cache purgé à la déconnexion. Les validations (LOTO, clôture) ne sont jamais acceptées hors ligne.

## D11 — Migration v7 : déterministe, traçable, sans invention
UUID v5 dérivés de l'identifiant source, `ON CONFLICT DO NOTHING` (réimport sans doublon ni écrasement), une seule transaction, simulation par défaut, enregistrement source conservé dans `import_rows`. Valeurs calculées par la v7 dans `data_quality.v7_inferred`. OT importés « à compléter », LOTO jamais validé, gammes / PM / étalonnages « à valider ».

## D12 — Données réseau OT exclues
Les colonnes IP, masque, réseau, switch, port, rack, câble du classeur des variateurs ne sont ni importées, ni écrites dans les rapports, ni commitées. Seuls TAG, modèle, désignation, salle électrique et CCM enrichissent le référentiel.

## D13 — Sauvegarde logique JSON en complément du PITR
`backup:export` (instantané cohérent, une instruction SQL) et `backup:restore` (ordre par clés étrangères, cycles complétés après coup, SHA-256, simulation par défaut, fusion sans écrasement). Le mode `app.restoring` évite les doublons d'audit pendant une restauration et n'a aucun effet pour les rôles de l'API.

## D14 — Code séparé par écran
Chargement à la demande des écrans (`React.lazy`) et bibliothèques dans des fichiers distincts (`vendor-react`, `vendor-supabase`, `vendor-query`) pour un premier chargement léger sur mobile et un meilleur cache.

## Dette connue
- Extension `pg_trgm` installée dans le schéma `public` (avertissement du conseiller Supabase) : à déplacer vers `extensions` lors d'une prochaine migration.
- Les tests pgTAP supposent une base sans jeu de démonstration (`npm run test:db:fresh`).
- Écrans P1/P2 (préventif, étalonnage, arrêts, KPI) : schéma et fonctions présents, écrans à construire.

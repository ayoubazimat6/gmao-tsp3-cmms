# Avancement

## Phases 0 à 2 — 19/12/2026

### Réalisé
- **Audit** de la v7.4 et plan de migration (`docs/architecture/INITIAL_AUDIT.md`), décisions (`DECISIONS.md`), dictionnaire de données généré (53 tables).
- **Base** : 10 migrations — sécurité (profils, rôles et permissions configurables, audit), référentiel (sites, localisations, équipements, relations, personnel, compétences, habilitations), DI / OT / opérations / gammes / comptes rendus, magasin (mouvements, stock non négatif), planning (plans, cellules, versions, destinataires, notifications), PM, étalonnage, arrêts, imports, pièces jointes, RLS sur toutes les tables, alertes `pg_cron`, idempotence hors ligne, mode restauration.
- **Workflow P0** côté serveur : score de préparation, contrôle de plan (bloquants / avertissements), « valider et diffuser » transactionnel et versionné, suivi des destinataires, accusé de réception, demandes de précision, exécution, compte rendu avec sortie de stock, clôture, relances.
- **Application** : connexion, mot de passe oublié, tableau de bord, équipements (arbre, recherche, fiche, QR, archivage, dépendances), DI, OT (édition, préparation, LOTO / permis, transitions), planning (grille 7 jours × 4 créneaux, glisser-déposer, contrôle, diffusion, suivi, versions, impression A4), « Mes tâches » mobile, notifications, magasin, administration (utilisateurs, personnel, audit). Écrans chargés à la demande.
- **Migration** : `import:v7` et `import:excel` (simulation par défaut, transaction unique, réimport sans doublon, rapport, colonnes réseau exclues).
- **Sauvegarde** : `backup:export` / `backup:restore`.
- **CI** GitHub Actions ; déploiement Vercel documenté (`vercel.json` avec en-têtes de sécurité).

### Tests exécutés (19/12/2026, base locale Supabase)
| Suite | Résultat |
|---|---|
| pgTAP (sécurité / RLS, workflow, exécution) | 65 / 65 réussis |
| Vitest unitaires (préparation, file hors ligne, importeurs) | 36 / 36 réussis |
| Bout en bout via l'API (12 étapes, de l'OT vague refusé à la clôture) | 12 / 12 réussis |
| TypeScript strict, ESLint, build, contrôle des secrets du bundle | OK |
| Navigateur (Chrome headless) : écrans principaux par rôle, création de plan, vue mobile technicien, CSP de production | aucune erreur console, aucune violation CSP |
| Import v7 réel + relance (idempotence) ; enrichissement Excel + relance | OK (comptages identiques à la relance) |
| Sauvegarde → base vide → restauration | 47 tables identiques ; refus d'une base non vide et d'un fichier altéré |

Non testé : impression papier réelle, scan du QR sur téléphone, Edge Function d'invitation (nécessite un projet Supabase hébergé), exécution de la CI sur GitHub (dépend de l'activation des Actions sur le dépôt), mode hors ligne sur un vrai appareil.

### Données
Aucune donnée réelle dans Git. Les rapports d'import (qui citent des TAG) sont hors dépôt. Synthèse de l'import de l'export v7 du 19/12/2026 : 957 équipements sur 958 (1 TAG en double non importé), 54 localisations, 13 personnes, 12 habilitations à vérifier, 88 blocs de routine, 164 OT « à compléter », 418 lignes d'historique, 14 PM et 36 gammes « à valider », 21 étalonnages « à valider », 9 articles. Enrichissement Excel : 343 équipements complétés (champs vides), 90 différences signalées sans écrasement, 251 TAG du classeur absents du référentiel (non créés).

### Sécurité
RLS partout, aucun droit pour `anon`, fonctions sensibles en `security definer` avec contrôle de permission, statuts protégés par triggers, aucun secret dans le frontend, inscriptions publiques désactivées, aucun compte codé en dur, aucune validation LOTO automatique, données réseau OT exclues.

### À configurer par l'utilisateur
Projets Supabase (recette, production) et Vercel, variables d'environnement, SMTP, premier Super Admin, activation de `pg_cron`, import réel en recette puis revue métier (cf. checklist de `docs/migration/MIGRATION_V7.md`).

### Prochaine étape (P1)
Écrans préventif (génération des échéances), étalonnage, arrêts, KPI ; compatibilités et réservations de pièces ; pièces jointes dans l'OT ; scan QR intégré ; tests hors ligne sur appareil.

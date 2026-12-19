# GMAO TSP3 — CMMS

GMAO multi-utilisateurs pour une équipe de maintenance Électricité & Instrumentation : référentiel équipements, ordres de travail précis, planning hebdomadaire validé et diffusé, espace technicien avec accusé de réception, compte rendu, magasin, alertes et audit.

Succède à la GMAO v7.4 (application locale `localStorage`). Dépôt **privé** : il ne contient aucune donnée industrielle réelle ; le jeu de démonstration est fictif.

## Pile
- **Frontend** : React 19, Vite, TypeScript strict, TanStack Query, PWA (hors ligne pour les techniciens).
- **Backend** : Supabase — PostgreSQL (règles métier en SQL), Auth, RLS sur toutes les tables, Storage privé, Edge Function d'invitation, `pg_cron`.
- **Hébergement** : Vercel (frontend statique) + Supabase.

## Démarrer en local
Prérequis : Node 22, Docker, `psql`.
```bash
npm ci
npx supabase start                    # base locale + Auth + API
npx supabase db reset                 # schéma + jeu de démonstration fictif
cp .env.example .env.local            # puis renseigner l'URL et la clé publique affichées par `supabase status`
npm run dev                           # http://127.0.0.1:5173
```
Comptes de démonstration **locaux uniquement** : `admin@`, `responsable@`, `planificateur@`, `chef@`, `tech1@`, `tech2@`, `magasin@`, `lecteur@` + `demo.local`, mot de passe `Demo-Gmao-2026`.

## Vérifications
| Commande | Contenu |
|---|---|
| `npm run typecheck` / `npm run lint` | TypeScript strict, ESLint |
| `npm test` | Tests unitaires (score de préparation, file hors ligne, importeurs) |
| `npm run test:db:fresh` | Réinitialise la base locale **sans** démo puis tests pgTAP (sécurité, RLS, workflow, exécution) |
| `npm run test:e2e` | Scénario complet via l'API réelle (base locale avec démo) |
| `npm run build` puis `npm run check:secrets` | Build et contrôle qu'aucun secret n'est dans le bundle |

La CI GitHub Actions (`.github/workflows/ci.yml`) exécute tout cela à chaque push.

## Scripts d'administration (poste d'administration, connexion directe à la base)
| Commande | Rôle |
|---|---|
| `npm run import:v7` | Reprise d'un export JSON v7 (simulation par défaut, `--apply`) |
| `npm run import:excel` | Enrichissement depuis le classeur des variateurs (colonnes réseau exclues) |
| `npm run backup:export` / `npm run backup:restore` | Sauvegarde / restauration JSON |
| `npx tsx scripts/docs/data-dictionary.ts` | Régénère le dictionnaire de données |

## Documentation
- Architecture : [audit initial](docs/architecture/INITIAL_AUDIT.md), [décisions](docs/architecture/DECISIONS.md), [dictionnaire de données](docs/architecture/DATA_DICTIONARY.md)
- Guides : [administrateur](docs/guides/ADMIN.md), [planificateur](docs/guides/PLANIFICATEUR.md), [technicien](docs/guides/TECHNICIEN.md), [magasinier](docs/guides/MAGASINIER.md)
- Déploiement : [Supabase + Vercel](docs/deployment/VERCEL.md), [démo publique facultative](docs/deployment/GITHUB_PAGES_DEMO.md)
- Exploitation : [migration depuis la v7](docs/migration/MIGRATION_V7.md), [sauvegarde / restauration](docs/operations/BACKUP_RESTORE.md), [exploitation](docs/operations/OPERATIONS.md)
- [Avancement par phase](docs/PROGRESS.md)

## Règles de sécurité du dépôt
- Jamais de clé `service_role`, mot de passe de base ou jeton dans le code, `.env` ou Git (`.env*` ignorés, contrôle du bundle en CI).
- Jamais d'export de production, de classeur industriel, de photo ou de rapport d'import dans Git (`.gitignore`).
- Pas de compte administrateur codé en dur ni de mot de passe par défaut hors du jeu de démonstration local.
- Aucune validation LOTO automatique ; pas de notification externe (e-mail, SMS, WhatsApp) sans configuration et accord explicites.

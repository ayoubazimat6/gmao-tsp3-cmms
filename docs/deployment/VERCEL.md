# Déploiement : Supabase + Vercel

Deux environnements conseillés : **recette** et **production**, chacun avec son projet Supabase et son projet Vercel.

## 1. Supabase

1. Créer le projet (région UE la plus proche). Noter l'URL et la **clé publique** (publishable / anon). La clé `service_role` ne quitte jamais le tableau de bord Supabase, les Edge Functions et le poste d'administration.
2. Extensions : activer `pg_cron` (Database → Extensions).
3. Schéma :
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push          # applique supabase/migrations/*
   ```
   Ne pas exécuter `supabase/seed.sql` en production (comptes de démonstration).
4. Authentication → Settings :
   - **Désactiver les inscriptions publiques** (comptes créés par invitation uniquement).
   - Site URL : l'URL Vercel de l'environnement ; Redirect URLs : `https://<domaine>/nouveau-mot-de-passe`.
   - Mot de passe : 10 caractères minimum, minuscules + majuscules + chiffres (aligné sur `supabase/config.jsonc`).
   - SMTP personnalisé recommandé pour les invitations et réinitialisations (le SMTP intégré est limité).
5. Edge Function d'invitation :
   ```bash
   npx supabase functions deploy admin-invite-user
   npx supabase secrets set ALLOWED_ORIGIN=https://<domaine> INVITE_REDIRECT_URL=https://<domaine>/nouveau-mot-de-passe
   ```
   `SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont fournis automatiquement aux fonctions.
6. Premier administrateur (aucun compte codé en dur) :
   - Authentication → Users → **Invite user** avec votre adresse ; acceptez l'invitation et choisissez un mot de passe.
   - SQL Editor :
     ```sql
     insert into public.user_roles(user_id, role_code)
     select id, 'super_admin' from auth.users where email = '<votre adresse>';
     ```
   - Les comptes suivants se créent depuis l'application (Utilisateurs & rôles).
7. Advisors (sécurité / performance) : vérifier l'absence d'alerte bloquante.

## 2. Vercel

1. Importer le dépôt GitHub privé (`Add New → Project`), framework **Vite** (détecté ; `vercel.json` fixe build, sortie, réécritures SPA et en-têtes de sécurité).
2. Variables d'environnement (Production et Preview séparées) :
   | Nom | Valeur |
   |---|---|
   | `VITE_SUPABASE_URL` | URL du projet Supabase de l'environnement |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | clé publique de ce projet |
   | `VITE_APP_ENV` | `Production` ou `Recette` |
   Aucune autre variable : surtout pas la clé `service_role`.
3. Déployer. Le contrôle `npm run check:secrets` (CI) échoue si un secret apparaît dans le bundle.
4. Domaine personnalisé facultatif ; mettre à jour Site URL / Redirect URLs Supabase et `ALLOWED_ORIGIN`.

### En-têtes appliqués (`vercel.json`)
CSP stricte (`script-src 'self'`, connexions limitées à `*.supabase.co`), `X-Frame-Options: DENY`, `nosniff`, HSTS, `Referrer-Policy`, `Permissions-Policy` (caméra autorisée pour un futur scan QR). Vérifié localement : aucune violation CSP sur les écrans principaux (19/12/2026). Si vous utilisez un domaine Supabase personnalisé, l'ajouter à `connect-src` et `img-src`.

## 3. Après chaque déploiement

- Connexion avec chaque rôle de test en recette.
- Créer un OT, le planifier, valider et diffuser, accuser réception côté technicien.
- `select * from cron.job_run_details order by start_time desc limit 5;`

## 4. Ce que l'utilisateur doit configurer lui-même

- Comptes Supabase et Vercel, facturation éventuelle (PITR = option payante).
- Projet de recette et de production, variables ci-dessus, SMTP.
- Le premier `super_admin`.

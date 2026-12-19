# Démo publique (facultative)

Une démo ne doit **jamais** contenir de donnée réelle et ne doit pas rendre ce dépôt public.

## Principe
- Un projet Supabase **dédié à la démo**, alimenté uniquement par `supabase/seed.sql` (site, équipements `DEMO_*`, comptes `@demo.local` fictifs).
- Le frontend construit avec `VITE_BASE_PATH=/<nom-du-dépôt-demo>/`, `VITE_APP_ENV=Démo` et l'URL / clé publique du projet de démo.

## Pourquoi ce n'est pas activé
- GitHub Pages sur un dépôt **privé** demande une offre payante, et une page Pages est publique : la publier est une décision de l'utilisateur.
- Les mots de passe de démonstration sont connus : le projet de démo doit être isolé, sans aucune donnée réelle, et réinitialisable.

## Mise en place (si décidée)
1. Créer le projet Supabase de démo, `supabase db push`, puis exécuter `supabase/seed.sql` dans le SQL Editor.
2. Construire :
   ```bash
   VITE_SUPABASE_URL=… VITE_SUPABASE_PUBLISHABLE_KEY=… VITE_BASE_PATH=/gmao-demo/ VITE_APP_ENV=Démo npm run build
   ```
3. Publier `dist/` (dépôt public séparé ne contenant que le build, ou Vercel avec un projet « demo »). Ajouter `404.html` = copie de `index.html` pour les routes de la SPA sur Pages.
4. Réinitialiser régulièrement la base de démo.

## Publication automatique (workflow `pages.yml`)
Le dépôt contient `.github/workflows/pages.yml`, qui compile et publie l'application à chaque push sur `main`, **seulement** si les variables ci-dessous existent.
1. Settings → Pages → Source : **GitHub Actions**.
2. Settings → Secrets and variables → Actions → onglet **Variables** : `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (clé publique), `VITE_APP_ENV` (facultatif).
3. Actions → « Publication GitHub Pages » → **Run workflow** (ou un push).
4. Supabase → Authentication → URL Configuration : Site URL `https://<compte>.github.io/<dépôt>/`, Redirect URL `https://<compte>.github.io/<dépôt>/nouveau-mot-de-passe`.

Note : GitHub Pages ne permet pas d'en-têtes HTTP personnalisés ; la CSP et les en-têtes de `vercel.json` ne s'y appliquent pas. Vercel reste recommandé pour la production.

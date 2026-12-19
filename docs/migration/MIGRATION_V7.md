# Migration depuis la GMAO v7.4

Objectif : reprendre les données de la v7 sans en inventer, sans rien perdre et en marquant tout ce qui reste à vérifier.

> Les fichiers source (export JSON, classeurs Excel) et les rapports contiennent des données réelles. Ils restent sur un poste ou un partage protégé : **jamais dans Git** (`.gitignore` les exclut), jamais dans un ticket ou un message.

## 1. Préparer

1. Dans la v7 : Paramètres → **Exporter** (JSON complet). Noter la date et l'heure.
2. Projet Supabase de **recette** avec le schéma à jour (`supabase db push`).
3. Sur le poste d'administration : Node 22, `psql`, le dépôt cloné, `npm ci`.
4. Chaîne de connexion **directe** à la base (Supabase → Project Settings → Database → Connection string, mode session). La garder dans une variable d'environnement locale, jamais dans un fichier commité :
   ```bash
   export SUPABASE_DB_URL='postgresql://postgres:<mot de passe>@<hôte>:5432/postgres'
   ```

## 2. Simulation (aucune écriture)

```bash
npm run import:v7 -- --file ~/exports/gmao_export.json --site-code <CODE_SITE> --site-name "<Nom du site>" --report-dir ~/gmao-rapports
```
Avec `SUPABASE_DB_URL` défini, le script exécute le SQL dans une transaction **annulée** : toutes les contraintes sont vérifiées, rien n'est écrit. Sans base, il produit seulement le SQL et le rapport.

Lire `import-v7-…-simulation.md` : volumes, points d'attention, anomalies (erreur / avertissement / info).

## 3. Import

```bash
npm run import:v7 -- --file ~/exports/gmao_export.json --site-code <CODE_SITE> --site-name "<Nom du site>" --apply --report-dir ~/gmao-rapports
```
- Une seule transaction : en cas d'erreur, rien n'est écrit.
- Relançable : même fichier ⇒ aucune ligne en double, aucune donnée modifiée depuis dans l'application n'est écrasée.
- Le rapport contient le comptage **avant / après** par table.
- Le journal est aussi en base : `imports`, `import_issues`, `import_rows` (enregistrement source complet).

### Ce que fait l'importeur v7

| Source v7 | Cible | Règle |
|---|---|---|
| areas / zones | `locations` (zone, sous-zone) | Sous-zones identiques à la casse près : un seul emplacement + avertissement. Quasi-doublons (« Scrubber1 » / « Scrubber 1 ») : signalés, **non fusionnés**. |
| assets | `equipment` | TAG d'origine conservé ; FR / EN séparés ; classe ; puissance si > 0 ; fiche technique, code MP2. Valeurs calculées par la v7 → `data_quality.v7_inferred`. TAG en double : second non importé (erreur). Identifiant v7 réutilisé pour un autre TAG : importé avec une référence suffixée (avertissement). Compléments `INF-*` marqués à vérifier. |
| teams, staff | `teams`, `staff` | Responsables = validateurs non exécutants ; habilitations → `certifications` source `v7_a_verifier` ; taux horaire non repris. |
| weeklyMatrix | `routine_blocks` | Zones, motif TAG, sous-zones strictes, opérations, équipe, intervenants rapprochés par nom (sinon laissés en note). Affectations par semaine non reprises. |
| workorders | `work_orders` + opérations + équipement + événement | Statut **à compléter**, LOTO « à préparer » si requis (**jamais validé**), permis non repris, aucune affectation ; valeurs v7 (technicien, poste, pièces…) conservées dans l'événement d'import. |
| history | `maintenance_history` | Lien équipement seulement si le texte désigne un TAG unique ; texte d'origine conservé ; statuts incohérents signalés, non corrigés. |
| pmTasks | `pm_plans`, `pm_tasks` | Contenu « à valider ». |
| checklistModels, dailyNormal, shiftRoutine | `task_templates` | Contenu « à valider ». |
| parts, stockMoves | `inventory_items` + 1 mouvement de reprise | Quantité v7 reprise « à vérifier par inventaire » ; mouvements v7 non rejoués. |
| calibrations | `calibration_records` | Résultat « à valider » ; tolérance marquée « non vérifiée ». |
| audit | `audit_logs` (`v7:…`) | Instantanés de plans non repris. |
| settings, rotation | `app_settings['import.v7.settings']` | Pour comparaison ; les paramètres actifs ne sont **pas** modifiés. Logo non repris. |

## 4. Enrichissement depuis le classeur des variateurs

```bash
npm run import:excel -- --file ~/sources/reseau.xlsx --nomenclature ~/sources/nomenclature.csv --site-code <CODE_SITE> --report-dir ~/gmao-rapports         # simulation
npm run import:excel -- --file ~/sources/reseau.xlsx --nomenclature ~/sources/nomenclature.csv --site-code <CODE_SITE> --apply --report-dir ~/gmao-rapports
```
- Lit uniquement TAG, modèle (« Elemento »), désignation, salle électrique, CCM.
- **Colonnes réseau exclues** (IP, masque, réseau, switch, port, rack, câble, test) : ni importées, ni écrites dans le rapport.
- Ne remplit que des champs **vides** ; une valeur différente est signalée, jamais écrasée.
- Un TAG absent du référentiel est listé ; `--create-missing` le crée, marqué « à vérifier ».
- Nomenclature : libellé de famille renseigné seulement si le code n'est pas ambigu (les codes à plusieurs sens sont listés).

## 5. Revue métier après import (checklist)

- [ ] TAG en double et identifiants réutilisés : arbitrer (archiver le mauvais, jamais supprimer l'historique).
- [ ] Équipements « complément v7 » : confirmer sur le terrain.
- [ ] Sous-zones quasi identiques : regrouper si c'est la même (déplacer les équipements, archiver l'autre).
- [ ] Criticité : saisir la criticité réelle (la valeur v7 reste visible dans `data_quality`).
- [ ] Gammes, PM, routines : relire, puis passer à « approuvé ».
- [ ] Étalonnages : tolérance documentée et sa source, périodicité.
- [ ] Habilitations : vérifier et dater.
- [ ] OT importés : compléter (opérations précises, critères, LOTO), valider, planifier — ou annuler s'ils sont obsolètes.
- [ ] Stock : inventaire physique, ajustement.

## 6. Bascule

1. Comptes : inviter chaque utilisateur (Utilisateurs & rôles), rattacher le compte à sa fiche personnel.
2. Construire et diffuser le premier plan dans l'application ; garder la v7 en lecture seule 1 à 2 semaines.
3. `npm run backup:export` juste après la bascule ; conserver l'export v7 final.

## 7. Retour arrière

Avant bascule : la v7 reste la référence ; l'import peut être refait sur une base de recette réinitialisée. Après bascule : restaurer la dernière sauvegarde (cf. [`BACKUP_RESTORE.md`](../operations/BACKUP_RESTORE.md)).

# Sauvegarde et restauration

Deux niveaux complémentaires.

## 1. Sauvegarde physique Supabase (référence)

- Plan Pro et plus : sauvegardes quotidiennes ; option **PITR** (restauration à la seconde) recommandée pour la production.
- Restauration : Supabase → Database → Backups. À répéter une fois en recette pour connaître la procédure.
- Sauvegarde complète manuelle (schéma + données + comptes Auth) :
  ```bash
  pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --file=gmao-$(date +%F).dump
  ```
- Les pièces jointes (Storage, bucket privé `attachments`) ne sont **pas** dans la base : les sauvegarder à part (API Storage ou commandes `supabase storage` de la CLI, encore expérimentales : vérifier la documentation de la version installée).

## 2. Sauvegarde logique JSON (portable, contrôlable)

```bash
export SUPABASE_DB_URL='postgresql://…'     # connexion directe, poste d'administration uniquement
npm run backup:export -- --out-dir ~/gmao-sauvegardes
```
- Toutes les tables du schéma `public`, en un instantané cohérent (une seule instruction SQL).
- Produit `backup-AAAA-MM-JJ-HH-MM.json` et son empreinte `.sha256`.
- Contient des données réelles : support chiffré, accès restreint, **jamais dans Git**.

### Restaurer

```bash
# 1. simulation (transaction annulée)
npm run backup:restore -- --file ~/gmao-sauvegardes/backup-….json --db-url "$CIBLE_DB_URL"
# 2. restauration réelle
npm run backup:restore -- --file ~/gmao-sauvegardes/backup-….json --db-url "$CIBLE_DB_URL" --apply
```
Options :
- `--without-accounts` : la base cible n'a pas les mêmes comptes Auth (nouveau projet). Profils, rôles, destinataires et notifications ne sont pas restaurés ; les liens vers les comptes sont vidés. Les utilisateurs sont ensuite réinvités et rattachés.
- `--merge` : la cible contient déjà des données ; seules les lignes absentes sont ajoutées, **rien n'est écrasé ni supprimé**.

Contrôles intégrés : format, empreinte SHA-256, version du schéma (avertissement si différente), refus d'écrire dans une base non vide sans `--merge`, une seule transaction, une trace `RESTORE` dans l'audit. Les séquences de numérotation (OT, DI) repartent après les numéros restaurés.

**Toujours restaurer d'abord sur un projet de recette**, vérifier, puis seulement décider d'une action sur la production.

## 3. Essai réalisé (19/12/2026, base locale)

Export de la base après import v7 + enrichissement Excel (53 tables, 7 808 lignes) → base vide (`db reset --no-seed`) → restauration `--without-accounts` : 47 tables strictement identiques en nombre de lignes, `audit_logs` = lignes sauvegardées + lignes de référence de la base neuve + 1 trace `RESTORE`. Relance sans `--merge` refusée (base non vide) ; relance `--merge` : aucune ligne ajoutée. Fichier altéré : refusé (empreinte).

## 4. Calendrier conseillé

| Quoi | Quand | Où |
|---|---|---|
| PITR / sauvegarde Supabase | continu / quotidien | Supabase |
| `backup:export` | hebdomadaire + avant chaque migration ou import | support chiffré hors Supabase |
| Pièces jointes | hebdomadaire | support chiffré |
| Test de restauration en recette | trimestriel | projet de recette |

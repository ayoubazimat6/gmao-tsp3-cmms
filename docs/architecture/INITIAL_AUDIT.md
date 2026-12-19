# Audit initial — GMAO TSP3 v7.4 (application locale)

Date : 19/12/2026. Périmètre : `index.html`, `app.js` (3 711 lignes), `seed_data.js` (1 006 lignes), `data.js`, `user_data.js`, `qrcode.js`, `styles.css`, `build_data.py`, `README.md`, `SPECIFICATION_PLAN_WEEKLY.md`, `CONTEXTE_GMAO_TSP3.md`, l'export JSON du 19/12/2026, le classeur réseau des variateurs et la nomenclature ISA.
`app1.js` n'a pas été utilisé comme référence (ancienne copie, cf. contexte).

> Ce document ne recopie aucune donnée industrielle : il décrit la structure et les volumes.

## 1. Architecture actuelle

| Aspect | Constat |
|---|---|
| Technologie | Une page HTML, JavaScript « vanilla » dans une IIFE, aucun serveur. |
| Persistance | Un objet unique sérialisé dans `localStorage` (clé `gmao_tsp3_v3`), sauvegardé à chaque action (`save()`). Export / import JSON manuel. |
| Données initiales | `data.js`, `seed_data.js` et `user_data.js` sont chargés dans le navigateur ; `user_data.js` (sauvegarde embarquée) n'est appliqué que sur un navigateur vierge. |
| Utilisateurs | Le nom et le rôle sont de simples paramètres saisis (`settings.user`, `settings.role`) : aucune authentification, aucun contrôle d'accès. |
| Multi-postes | Impossible : chaque navigateur a sa propre copie ; deux personnes divergent sans le savoir. |
| Rendu | Chaînes HTML injectées par `innerHTML` (avec une fonction d'échappement `esc`). |
| Audit | Tableau `audit` dans le même objet, modifiable et effaçable comme le reste. |
| Impression | Feuilles A4 générées par le navigateur, options riches (`printOpts`). |

## 2. Volumes de l'export du 19/12/2026

| Collection | Lignes | Remarques |
|---|---:|---|
| assets | 958 | 720 équipements / 238 instruments ; 7 groupes de zones ; 1 TAG en double ; 1 identifiant v7 porté par deux TAG différents ; 10 équipements « complémentaires » ajoutés par la v7 (`INF-*`). |
| history | 418 | Rapports journaliers ; champ « statut » visiblement décalé sur une partie des lignes (noms, postes). |
| weeklyMatrix | 88 | Blocs du plan weekly (zone / récurrent), 4 créneaux. |
| workorders | 164 | Tous « Planifié » ; 46 avec LOTO requis ; 117 marqués « LOTO validé » sans trace de qui/quand. |
| staff | 13 | 2 validateurs (non exécutants), 11 techniciens répartis en 4 groupes de rotation + équipe normale. |
| pmTasks | 14 | Périodicités jour / semaine / mois / compteur. |
| calibrations | 21 | Majoritairement « À planifier » ; tolérances souvent identiques (±1 %). |
| parts / stockMoves | 9 / 6 | Stock déclaratif. |
| checklistModels, dailyNormal, shiftRoutine | 8 / 7 / 21 | Gammes et routines. |
| audit | 150 | Journal v7 (avec instantanés de plans). |
| requests (DI) | 0 | |

## 3. Données calculées ou supposées par la v7 (à ne pas reprendre comme faits)

`seed_data.js › enrichAssets()` complète chaque équipement au chargement. Les valeurs suivantes **ne proviennent pas du terrain** :

| Champ v7 | Comment il est obtenu | Traitement dans la migration |
|---|---|---|
| `criticality` | `inferCriticality()` (règles sur le TAG / la désignation) | Rangé dans `equipment.data_quality.v7_inferred` ; colonne `criticality` laissée vide. |
| `voltage`, `nominalCurrent` | `inferVoltage()`, `computeNominalCurrent(power, voltage)` | Idem. |
| `hoursRun` | `1200 + (index × 37) mod 4500` (valeur artificielle) | Idem. |
| `roundDay` | `inferRoundDay()` | Idem. |
| `components` | `defaultComponents()` (composants types) | Non importés (nombre seulement). |
| `specs.ip`, `specs.manufacturer` | Valeurs par défaut (« IP55 », « ABB / WEG / Siemens »…) | Idem. |
| `team` | Équipe par défaut selon la classe | Idem. |
| `zone` | `inferZone()` si absente (règles sur le TAG) | Importée comme localisation **à confirmer** (note dans le rapport). |
| `name` FR / EN | `translateToBilingual()` (traduction automatique ES → FR/EN) | Importée, à relire. |
| Équipements `INF-*` | `SUPPLEMENTAL_ASSETS` ajoutés par le code | Importés avec l'indicateur `complement_v7_a_verifier`. |
| Tolérance d'étalonnage | Souvent « ±1 % » sans source | `tolerance_source` = « v7 — non vérifiée », résultat « à valider ». |

## 4. Risques et dette technique

1. **Perte de données** : un nettoyage du navigateur, un autre poste ou un import JSON écrasent tout ; aucune sauvegarde serveur.
2. **Sécurité** : aucune authentification ; n'importe qui peut se déclarer « Responsable » et valider un LOTO ou un plan.
3. **Traçabilité** : l'audit est un tableau modifiable ; les validations LOTO / permis sont de simples booléens sans auteur ni date.
4. **Qualité de données** : valeurs inférées mêlées aux données réelles (§3) ; doublons de TAG et d'identifiants ; sous-zones quasi identiques (espaces, casse) ; statuts d'historique incohérents.
5. **Diffusion du plan** : impression et diffusion hors application ; aucun accusé de réception, aucune relance, aucune version.
6. **Maintenabilité** : un fichier de 3 700 lignes, état global, rendu par concaténation HTML, aucun test automatisé exécutable en continu (les scripts jsdom de la v7 ne sont pas fournis).
7. **Données sensibles** : le classeur des variateurs contient l'adressage du réseau OT (IP, masques, switches, ports) ; il ne doit pas circuler dans une application web ni dans Git.

## 5. Ce qui est repris (logique métier, pas le code)

- Les 4 créneaux (Normal, Poste 1 06–14, Poste 2 14–22, Poste 3 22–06) et la rotation 8 jours des 4 groupes (`S1,S1,S2,S2,S3,S3,R,R`, décalages A0/B2/C4/D6), désormais en paramètres.
- Les blocs du plan weekly (zone, motif TAG, sous-zones strictes, opérations) → `routine_blocks` + fonction `routine_block_equipment()`.
- Les contrôles de conflits (double affectation, LOTO, surcharge, repos, habilitation) → `plan_check` côté serveur.
- Le plan A4 imprimable (général et fiche par technicien) et le QR code par équipement.
- La distinction exécutant / validateur.

## 6. Ce qui n'est pas repris

- Le stockage `localStorage` comme source de vérité (remplacé par PostgreSQL ; le navigateur ne garde qu’un cache hors ligne des tâches du technicien, purgé à la déconnexion).
- Les valeurs inférées (§3) comme données réelles.
- La suppression physique d'OT / DI (remplacée par annulation / archivage).
- Les validations LOTO / permis importées (toujours à refaire par une personne habilitée).

## 7. Plan de migration (résumé)

1. Déployer le schéma sur un projet Supabase de **recette**.
2. `npm run import:v7` en simulation contrôlée (transaction annulée), lecture du rapport.
3. Import réel, puis `npm run import:excel` (enrichissement des champs vides, colonnes réseau exclues).
4. Revue métier : TAG en double, compléments v7, sous-zones, criticité, gammes, PM, étalonnages, habilitations.
5. Création des comptes (invitation), rattachement compte ↔ fiche personnel.
6. Premier plan hebdomadaire construit et diffusé dans l'application, en parallèle de la v7 pendant une à deux semaines.
7. Bascule, export de sauvegarde, archivage de la v7 en lecture seule.

Procédure détaillée : [`docs/migration/MIGRATION_V7.md`](../migration/MIGRATION_V7.md).

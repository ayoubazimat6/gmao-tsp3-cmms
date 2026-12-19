# Guide administrateur

Rôles concernés : **Super Admin**, **Admin GMAO**.

## Comptes et rôles
- Aucun compte n'est créé automatiquement en production, aucune inscription publique. Le premier Super Admin est désigné par SQL (cf. `docs/deployment/VERCEL.md`).
- **Utilisateurs & rôles** → saisir nom, adresse, rôle → **Envoyer l'invitation**. L'invité choisit son mot de passe via le lien reçu (10 caractères min., majuscules, minuscules, chiffres).
- Un rôle peut être limité à une équipe (périmètre) : un chef d'équipe ne voit alors que les OT de son équipe.
- Seul un Super Admin peut attribuer ou retirer le rôle Super Admin.
- Désactiver un compte (départ) plutôt que le supprimer : l'historique et l'audit restent lisibles.

| Rôle | Peut notamment |
|---|---|
| Super Admin | Tout, y compris rôles, paramètres, suppression physique d'un équipement sans dépendance |
| Admin GMAO | Utilisateurs, référentiel, imports, sauvegarde, planning complet |
| Responsable maintenance | Valider OT, plans et LOTO, diffuser, clôturer, audit |
| Planificateur | Préparer OT et plans, diffuser un plan validé ; pas de validation de plan |
| Chef d'équipe | Superviser, clôturer, lire les OT (de son équipe si périmètre) |
| Technicien | Ses tâches, accusé de réception, compte rendu, DI |
| Magasinier | Articles, mouvements, réservations |
| Lecteur | Lecture seule, y compris l'audit |

La matrice exacte est en base (`role_permissions`) et se modifie par SQL ; chaque changement est audité.

## Équipes et personnel
**Équipes & personnel** : équipes (normale, postes, supervision), fiches personnel (spécialité, groupe de rotation A/B/C/D ou Normal, exécutant / validateur, capacité journalière), rattachement d'un compte à une fiche (indispensable pour que la personne voie « Mes tâches »).

## Référentiel
- Archiver ou déclasser un équipement au lieu de le supprimer. L'onglet **Dépendances** montre ce qui y fait référence.
- Recherche de doublons de TAG avant création.

## Audit
**Journal d'audit** : qui a fait quoi et quand, avec valeurs avant / après. Non modifiable depuis l'application.

## Imports, sauvegardes
Depuis un poste d'administration (jamais depuis le navigateur) : `docs/migration/MIGRATION_V7.md`, `docs/operations/BACKUP_RESTORE.md`.

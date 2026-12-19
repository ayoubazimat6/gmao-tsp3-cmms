# Guide magasinier

Écran **Magasin PDR**.

## Articles
**Nouvel article** : code article (unique), désignation, unité, seuil de réapprovisionnement. (Article critique et compatibilités équipements existent en base ; leur écran est prévu en P1.) Un article n'est pas supprimé : il est archivé.

## Mouvements
Le stock d'un article est **la somme de ses mouvements** : on ne modifie jamais une quantité à la main.
**Nouveau mouvement de stock** : réception, entrée, sortie, retour, transfert, ajustement (+/−), rebut — quantité, motif obligatoire, référence (BL, bon, inventaire…).
- Une sortie qui rendrait le stock négatif est refusée.
- Les consommations déclarées dans un compte rendu d'OT créent automatiquement une « sortie OT ».

## Demandes de pièces
Les techniciens peuvent **demander une pièce** depuis une tâche : la demande apparaît dans les échanges de l'OT. (Les réservations de pièces par OT existent en base ; leur écran est prévu en P1.)

## Après la reprise v7
Chaque article repris porte un mouvement « Reprise stock v7 (à vérifier par inventaire) ». Faire un inventaire physique et corriger par **ajustement**, avec la référence de l'inventaire.

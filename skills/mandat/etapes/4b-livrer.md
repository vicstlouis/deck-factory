# Étape 4b · Bâtir le classeur

Entrée : « Livrables promis » de `1-cadrage.md`, « Chemin retenu » de `3-analyses.md`, le jugement de `4-contestation.md`, `preuves.csv`, et les fichiers du client lus par programme. Sortie : le classeur dans le dossier du mandat, son script de construction dans `calculs/`, et `livrable.md` (modèle `../modeles/livrable.md`). Plafond 60 k.

Toujours chercher l'occasion d'un classeur Excel. Le bâtir quand le mandat en promet un (« Livrables promis »), et aussi quand les chiffres du deck viennent de données à recalculer, comparer ou tenir à jour : sans fichier promis, le classeur sert au moins de source aux graphiques et tableaux du deck. Le sauter seulement si le deck n'a aucun chiffre tiré de données (mandat qualitatif) : l'écrire dans `livrable.md` avec la raison, puis passer à l'étape 5.

Un onglet `Deck` donne, pour chaque graphique et tableau chiffré du deck, la plage qu'il affiche, calculée par formule depuis les autres onglets. L'étape 6 cite ces plages avec `@ classeur.xlsx!Deck!A1:D9` au lieu de recopier les chiffres. Chaque chiffre de ces plages a sa preuve.

## À faire
- Le client a un fichier : partir d'une copie, jamais d'un fichier vide ni de l'original. Garder ses formules, ses modèles et les onglets qui servent encore. Ce qui est retiré est nommé dans `livrable.md`. Sans fichier du client : partir des données lues à l'étape 3 (`calculs/`).
- Onglets demandés par le client (one-pager, courriel, maquette) : les reprendre dans son ordre et avec ses noms. Donner un rôle écrit à chaque onglet, sinon le signaler.
- Structure d'un classeur qui dure (DEM16) : une table de données saisie une seule fois, des hypothèses, des calculs qui lisent les deux, des vues sans saisie, un guide d'utilisation, des contrôles qui affichent OK ou un écart.
- Appliquer les corrections de l'analyse. Chaque correction renvoie à un numéro de preuve. Un chiffre qui change (nouvelle source, formule corrigée) reçoit une nouvelle preuve, et le deck prend la valeur du fichier.
- Guide d'utilisation en premier onglet : rôle de chaque onglet (saisie oui ou non, fréquence), mise à jour pas à pas, règles, corrections faites, points à trancher avec le client.
- Aucune formule vers un autre fichier, aucun mot de passe dans une cellule, aucun nom de personne ajouté.
- Script de construction gardé dans `calculs/` et relançable. Excel par COM (PowerShell) garde les formules, les tableaux croisés et les graphiques ; openpyxl les perd à l'enregistrement.
- Excel en français par COM : `NumberFormatLocal` (`# ##0`, `0%`, `aaaa-mm-jj`), pas de plage à virgule (`A1:B2,D1:E2`), tableau croisé sur une plage fixe, construire dans le dossier temporaire puis copier (un dossier synchronisé peut bloquer l’enregistrement). Retirer les filtres actifs (`ShowAllData`) avant d'écrire des formules : Excel n'écrit pas dans les rangées cachées par un filtre. Rangées et colonnes vides mises en forme (bandeau « classeur lent ») : les supprimer avec `Delete` au-delà de la dernière cellule remplie et des graphiques, puis recompter les erreurs ; `ClearFormats` grossit le fichier. L'export PDF peut bloquer : pour voir un onglet, `Range.CopyPicture` puis l'image du presse-papiers. En PowerShell, `@('=' + $a, 'x')` se découpe mal : parenthèses autour de chaque élément.

## Vérifier par script
Ordre et noms des onglets, contrôles à OK, 0 cellule en erreur dans les onglets créés, 0 lien externe, chiffres clés égaux aux preuves, une seule sorte de valeur par colonne de la table de données (pas de « 2018 » en texte à côté de 2018). Puis regarder en image chaque tableau de bord et chaque graphique : dates plausibles, pas de texte à la place d'un chiffre, axes lisibles, libellés en français. Le résultat va dans `livrable.md`.

## Critères de passage
- [ ] Le classeur existe dans le dossier du mandat et s'ouvre sans réparation, ou `livrable.md` dit pourquoi il n'y en a pas.
- [ ] Chaque graphique et tableau chiffré du deck a sa plage dans l'onglet `Deck`.
- [ ] Chaque onglet a un rôle écrit dans le guide et dans `livrable.md`.
- [ ] Contrôles à OK, 0 erreur dans les onglets créés, 0 lien externe.
- [ ] Chaque correction et chaque chiffre clé a un numéro de preuve.
- [ ] Les points à trancher avec le client sont listés.

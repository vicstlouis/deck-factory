# Étape 6 · Contenu

Entrée : `histoire.txt` (statut approuvé) et `preuves.csv`, plus `../voix.md`. Sortie : `contenu.txt`. Plafond 8 k.

## À faire
- Refuser de commencer si `statut:` n'est pas `approuvé`.
- Lire le format dans `${CLAUDE_SKILL_DIR}/../deck/SKILL.md` et l'appliquer. Même ordre de pages et mêmes titres que l'histoire.
- Ajouter dans chaque page `preuve: P3, P7` et `aussi: chiffre, tableau` (jamais dessinés).
- Page `blanche` : `# blanche | Titre` et des lignes `cadre: Graphique des ventes par région`.
- Chaque chiffre vient de preuves.csv, écrit avec la même valeur et la même unité, et compare : période passée ou repère public sourcé. Sans comparaison possible, le noter « à compléter », jamais inventé. Graphiques et tableaux chiffrés : les prendre dans l'onglet `Deck` du classeur de l'étape 4b avec `@ classeur.xlsx!Deck!A1:D9`, sans recopier les chiffres.
- Une ligne « calculé » du contrôle qui touche un titre : confirmer que c'est le bon calcul, sinon ajouter la preuve.
- Répondre aux questions probables de la salle dans les notes ou en annexe, avec la voix du client.
- Aucun mot du processus interne (atelier, rôles, colonne vertébrale), aucun nom de responsable, aucun nom d'un autre client.

## Vérifier
`node "${CLAUDE_SKILL_DIR}/controles/verifier.mjs" "<dossier du mandat>"`, corriger, relancer, jusqu'à code de sortie 0. Les avertissements de langue : les lire, corriger ceux qui touchent un titre.

## Critères de passage
- [ ] `verifier.mjs` : zéro erreur.
- [ ] Tous les chiffres existent dans preuves.csv ; chaque chiffre public a adresse et extrait.
- [ ] Mêmes pages, même ordre, mêmes titres que `histoire.txt`.
- [ ] Zéro deux-points dans un titre ; zéro mot de `controles/mots-interdits.txt`.
- [ ] Chaque page a `preuve:` (sauf `blanche` et couverture).

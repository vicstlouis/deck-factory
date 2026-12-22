# Étape 5 · Histoire

Entrée : `4-contestation.md`, `3-analyses.md`, `preuves.csv` et `livrable.md` (les quatre seuls fichiers lus), plus `../voix.md`. Un classeur promis au client est présenté dans le deck (à quoi il sert, comment le tenir à jour). Sortie : `histoire.txt` (modèle `../modeles/histoire.txt`), `statut: à approuver`. Plafond 6 k.

## À faire
- Réécrire chaque titre dont l'hypothèse a été révisée ou réfutée : il dit ce que les données montrent.
- La réponse d'abord (`réponse:`), puis les pages dans l'ordre : contexte et base, taille de l'enjeu, causes par branche, ce que ça implique, mise en oeuvre.
- Ordre des pages et plan : lire les fiches « deck » et « plan » notées au cadrage, `node "${CLAUDE_SKILL_DIR}/controles/methodes.mjs" <numéros>`. S'en servir comme liste de contrôle. L'argument de ce client décide de l'ordre, et une page sans preuve tombe.
- Mise en oeuvre : étapes, jalons, critères de succès, portes de décision (mesure, seuil, quand, que faire). Aucun nom de responsable.
- Chaque page : un type, un titre complet, un titre court, `preuve:`, `aussi:` (autres formes possibles avec les mêmes données).
- Couper toute page qu'on peut enlever sans perdre l'argument.
- Relire la fiche du problème (`1-cadrage.md`) : la réponse atteint-elle la mesure du succès ?
- Types de page : ceux du tableau de `${CLAUDE_SKILL_DIR}/../deck/SKILL.md`, plus `blanche`.

## Critères de passage
- [ ] `réponse:` répond à la question de `question:` en 2 phrases, avec la décision, le montant et la date.
- [ ] Lire seulement les titres complets, dans l'ordre : l'argument se suit sans trou (le relire une fois à haute voix).
- [ ] Chaque page a une idée et au moins un numéro de preuve ; aucun numéro absent de preuves.csv.
- [ ] Aucune page enlevable sans perte pour l'argument (la liste des pages coupées est dite à la personne).
- [ ] Aucun type de page 3 fois de suite ; aucun titre avec deux-points.
- [ ] La fin contient décision, montant et date.
- [ ] Les titres passent `voix.md`.

## Arrêt 2
Montrer la question, la réponse, puis les titres courts, une ligne par page. Attendre l'accord de la personne. Ensuite, changer `statut:` en `approuvé`. Ses corrections se font dans `histoire.txt`, pas dans le chat seulement.

# Étape 1 · Cadrer

Entrée : documents du client, demande de la personne. Sortie : `1-cadrage.md` (modèle `../modeles/1-cadrage.md`). Plafond 8 k.

## À faire
- Lire le contexte (règle 2 du SKILL). Choisir la fiche de domaine.
- Proposer 2 ou 3 formulations de la question, la recommandée en premier. La personne choisit si l'écart compte, sinon prendre la première.
- Remplir la fiche du problème : question, décision à prendre, qui décide, échéance, mesure du succès, précision voulue, hors sujet.
- Écrire la réponse du premier jour : situation, complication, résolution. Une phrase chacune, avant toute analyse.
- Constats généraux : `node "${CLAUDE_SKILL_DIR}/controles/constats.mjs"` liste les besoins et les secteurs, puis `constats.mjs "<besoin,besoin>" "<secteur>"`. En garder 3 à 6 qui collent vraiment, réécrits pour ce client, avec leur piège. Aucun ne colle : l'écrire.
- Méthodes : `node "${CLAUDE_SKILL_DIR}/controles/methodes.mjs" "<besoin,besoin>"` donne les titres des fiches (démarches, grilles, entrevues, indicateurs, livrables, plans, ordres de pages, sources). Écrire dans « Méthodes utiles » les 4 à 8 numéros qui serviront, avec l'étape. Lire au complet (`methodes.mjs ENT1,ENT6`) seulement les entrevues, pour les questions au client.
- Lister les données reçues et celles qui manquent.
- Noter les livrables promis au client (section « Livrables » du mandat, one-pager, courriel), avec les onglets ou la forme demandés s'ils sont donnés. Noter aussi si un classeur servirait au client ou aux chiffres du deck, même sans être promis : il se bâtit à l'étape 4b.

## Critères de passage
- [ ] Une seule question, avec un chiffre ou une date mesurable.
- [ ] Décision, décideur, échéance, mesure du succès et hors sujet : tous remplis.
- [ ] 5 questions au client au plus, chacune liée à une donnée manquante qui change la réponse.
- [ ] Réponse du premier jour en trois phrases.
- [ ] Domaine nommé (ou « aucun, fiche à créer »).
- [ ] « Méthodes utiles » remplie, ou « aucune ne colle » écrit.
- [ ] « Livrables promis » rempli (fichier et forme, ou « présentation seulement »).
- [ ] Le fichier tient sur une page.

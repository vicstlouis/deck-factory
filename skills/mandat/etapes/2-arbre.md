# Étape 2 · Arbre MECE

Entrée : `1-cadrage.md` seulement. Sortie : `2-arbre.md` (modèle `../modeles/2-arbre.md`). Plafond 8 k. Se termine par l'ARRÊT 1.

## À faire
- Lire les grilles et démarches notées dans « Méthodes utiles » : `node "${CLAUDE_SKILL_DIR}/controles/methodes.mjs" <numéros>`. Elles aident à ne rien oublier, elles ne remplacent pas la question du client.
- Proposer 2 ou 3 découpages différents (par client et produit, par moteur de valeur, par conditions de la décision). Une ligne chacun. En recommander un.
- Pour le découpage retenu : 3 à 5 branches, chacune une phrase d'hypothèse, jamais une étiquette. Chaque feuille aussi.
- Chaque feuille : hypothèse, analyse qui la prouverait, donnée, ce qui la réfuterait.
- Noter chaque feuille en importance et en influence (le décideur peut-il agir dessus) : haute, moyenne, basse.
- Garder les feuilles qui expliquent l'essentiel. Écrire la raison de chaque branche ou feuille coupée.
- « Constats à tester » du cadrage : chacun devient une feuille, ou une coupe avec sa raison. L'arbre se découpe d'abord selon la question du client, jamais selon les constats.
- Numéroter : 1, 1a, 1b, 2…

## Critères de passage
- [ ] 3 à 5 branches.
- [ ] Sans chevauchement : on peut dire, pour chaque donnée connue, dans quelle seule branche elle va.
- [ ] Complet : quand le sujet a un total (profit, volume, coût), les branches s'additionnent à ce total, sinon la raison est écrite.
- [ ] Toutes les phrases d'un noeud sont des hypothèses qui peuvent être fausses.
- [ ] Chaque feuille gardée a les quatre éléments ci-dessus et deux notes.
- [ ] Une solution à choisir : les critères et leurs poids sont écrits avant les notes, et montrés à l'arrêt 1.
- [ ] Chaque coupe a sa raison en une ligne.
- [ ] Les analyses qui peuvent éliminer une branche sont marquées « d'abord ».

## Arrêt 1
Montrer : la question, les découpages en une ligne chacun, l'arbre retenu en liste à retrait (code, hypothèse, notes, gardée ou coupée). Choix : garder (recommandé), autre découpage, changer des branches, remettre une coupe. Ne pas passer à l'étape 3 sans réponse.

# Étape 4 · Contester

Entrée : `1-cadrage.md`, `2-arbre.md`, `3-analyses.md`, `preuves.csv`. Sortie : `4-contestation.md` (modèle `../modeles/4-contestation.md`). Plafond 20 k.

## Qui
Un **agent neuf**, lancé par la session (Agent, sans contexte hérité, pas un fork). Il reçoit les chemins des quatre fichiers ci-dessus, du dossier `calculs/` et des fichiers de données du client. Pas les notes ni les entrevues, pas la conversation.

## Texte exact à lui donner
```
Tu es un associé sceptique. Lis seulement ces fichiers : <chemins de 1-cadrage.md, 2-arbre.md, 3-analyses.md, preuves.csv>. Pour refaire un calcul seulement, tu peux ouvrir <calculs/> et lire par script <fichiers de données>. Écris en français, mots simples.
1. Défends la recommandation contraire ou la meilleure option rivale, même si l'arbre ne la contient pas. Chiffre-la avec les preuves existantes.
2. Pour chaque hypothèse gardée : confirmée, réfutée ou incertaine, avec une ligne de raison.
3. Liste les contraintes (argent, délais, approbations) et les coûts connus. La recommandation tient-elle avec tous?
4. Donne le seuil d'échec : la valeur de l'hypothèse la plus sensible où la recommandation cesse d'être bonne.
5. Refais le calcul des chiffres qui portent la réponse et de 10 autres pris au hasard dans preuves.csv, par script, avec les colonnes calcul et emplacement. Dis pour chacun : trouvé, écart ou impossible à vérifier.
6. Donne les 3 objections les plus fortes, de la plus forte à la moins forte.
Ne modifie aucun des fichiers lus. Écris seulement 4-contestation.md, au format du modèle <chemin du modèle>.
```

## Après
Juger chaque constat (l'agent voit moins de contexte). Corriger les chiffres en écart dans `preuves.csv` et `3-analyses.md`. Pour chaque objection : écrire la réponse avec une preuve, ou la transformer en risque avec son signal d'alerte. Une hypothèse réfutée renvoie à l'arbre.

## Critères de passage
- [ ] Chaque hypothèse gardée est confirmée, réfutée ou incertaine.
- [ ] Les 3 objections ont une réponse sourcée (numéro de preuve) ou sont devenues des risques avec signal d'alerte.
- [ ] Une option rivale est chiffrée et la raison de garder la recommandation est écrite.
- [ ] Le seuil d'échec est écrit, avec la valeur bas, base, haut du chiffre de tête.
- [ ] Les chiffres qui portent la réponse et 10 autres sont vérifiés ; chaque écart est corrigé ou expliqué.
- [ ] Si l'hypothèse la plus sensible tombe, retour à l'étape 2 ou 3 avant de continuer.

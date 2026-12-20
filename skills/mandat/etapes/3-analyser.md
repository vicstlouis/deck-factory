# Étape 3 · Analyser

Entrée : `2-arbre.md` et la partie « Méthodes utiles » de `1-cadrage.md`, plus les données du client lues par programme. Sorties : `3-analyses.md`, `preuves.csv` (modèles `../modeles/`). Plafond 60 k.

## Méthode
- **Profil d'abord** : `node "${CLAUDE_SKILL_DIR}/controles/profil.mjs" "<fichier>" [--feuille Nom]`. Lire le résumé, jamais le fichier en entier.
- **Calculs par script** (Node ou Python du poste) qui lit le fichier du client. Jamais de calcul de tête. Écrire le script dans le dossier du mandat sous `calculs/` et le garder. La colonne `calcul` de preuves.csv nomme le script et la ligne.
- Démarches, indicateurs et sources notés dans « Méthodes utiles » : `node "${CLAUDE_SKILL_DIR}/controles/methodes.mjs" <numéros>`. Suivre la démarche, l'adapter au client, dire ce qui a été sauté et pourquoi.
- Ordre : analyses « d'abord » de l'arbre, puis par importance. Un ordre de grandeur (min, probable, max) avant tout modèle détaillé.
- **preuves.csv rempli au fur et à mesure** : une rangée par chiffre qui pourra être affiché, y compris les cellules d'un tableau, les seuils et les sommes de trois chiffres ou plus. Le script écrit lui-même ses rangées. Identifiants P1, P2…
- **Public** : lire la fiche de domaine et les fiches « sources » pour savoir où chercher. 10 recherches web au plus par mandat sans l'accord de la personne, seulement pour les feuilles gardées, par secteur et sujet, jamais avec le nom du client ni un détail confidentiel. Copier l'extrait de la page d'origine, avec population, période et base. Un chiffre public qui ira dans un titre ou le sommaire a une deuxième source indépendante, sinon `confiance` = « une seule source ».
- Comparer chaque chiffre clé du client à un repère public. En cas de conflit : le chiffre du client décrit le client, le public sert de comparaison, l'écart est expliqué.
- Verdict par feuille : confirmée, révisée (vraie, autre taille ou moment) ou réfutée, avec une ligne. Une branche réfutée : retour à `2-arbre.md` pour cette branche, on ne remplit pas des pages qui ne tiennent plus.

## Critères de passage
- [ ] Aucun chiffre de `3-analyses.md` sans numéro de preuve ; chaque P a une rangée dans preuves.csv.
- [ ] Les totaux du client sont réconciliés : l'écart avec le total du client est écrit (0 ou expliqué).
- [ ] Colonne `origine` remplie (client ou public) partout ; `emplacement` de chaque rangée permet de retrouver le chiffre.
- [ ] Chaque rangée publique a une adresse avec date de consultation et un extrait.
- [ ] Sensibilité sur les 2 ou 3 hypothèses qui comptent : valeur de basculement et résultat bas, de base, haut.
- [ ] Aucune corrélation présentée comme une cause : le mot « cause » exige un mécanisme ou un test écrit.
- [ ] Chaque feuille gardée a un verdict.
- [ ] Au plus 10 recherches web, ou son accord noté.

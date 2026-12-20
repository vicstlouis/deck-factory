# Deck Factory

Deux commandes pour Claude Code.

| Commande | Ce qu'elle fait |
|---|---|
| **`/mandat`** | Tout le mandat, du dossier du client au PowerPoint. Deux arrêts pour ton accord, sur l'arbre puis sur les titres |
| **`/deck`** | Seulement la présentation, à partir d'un dossier, de fichiers ou de quelques informations |

Les deux finissent par la **Deck Factory**, une page qui s'ouvre dans Chrome. Tu y choisis le style de chaque page, tu montes ton deck et tu exportes un vrai PowerPoint modifiable.

## Installer

1. Télécharge [deck-factory.zip](https://github.com/vicstlouis/deck-factory/releases/latest/download/deck-factory.zip) et extrais-le.
2. Double-clique sur **Installer-Windows.cmd**, ou sur **Installer-Mac.command**.
3. Ferme et rouvre Claude Code.

Windows peut afficher un avertissement, parce que le fichier vient d'Internet. Clique sur « Informations complémentaires », puis « Exécuter quand même ». Sur Mac, fais un clic droit, puis « Ouvrir ».

Si l'ordinateur bloque l'installateur, ouvre Claude Code dans le dossier extrait et écris « installe Deck Factory avec installer.mjs ».

Il faut [Claude Code](https://claude.com/claude-code) (terminal, VS Code ou application de bureau) et Chrome ou Edge. Si Node manque, l'installateur te guide.

## Utiliser

```
/mandat C:\Mandats\Mon client
```

```
/deck fais 8 pages pour le conseil à partir du dossier C:\Documents\Budget
```

Tu peux aussi le demander en mots simples, par exemple « fais le mandat complet avec ce dossier ».

[Parcours mandat.html](Parcours%20mandat.html) montre chaque étape et les arrêts. [Deck Factory.html](Deck%20Factory.html) s'ouvre aussi seule, sans Claude.

## Confidentialité

- Les documents du client et les présentations restent dans ton dossier. Claude lit ce dont il a besoin, comme dans toute conversation avec lui.
- Les recherches web se font par secteur, jamais avec le nom du client.
- `constats.json` et `methodes.json` contiennent des constats et des façons de faire générales, sans nom ni chiffre de client. Garde la même règle si tu en ajoutes.
- L'exemple, Givrel, est une entreprise inventée.

## Adapter à toi

Dans `.claude/skills/mandat`, une mise à jour ne touche jamais à ces fichiers.

- `ma-voix.md`, les titres que tu aimes et ceux que tu corriges
- `mes-constats.json` et `mes-methodes.json`, tes propres constats et façons de faire
- les fiches de secteur que tu ajoutes dans `domaines`

Pour mettre à jour, télécharge la nouvelle version et relance l'installateur. Pour désinstaller, supprime les dossiers `mandat` et `deck` de `.claude/skills`.

## Licences

La méthode s'inspire en partie de [hire-your-mck](https://github.com/brianlee0113/hire-your-mck) de Brian Lee, licence MIT, texte dans `LICENSE-hire-your-mck.txt`. Les PowerPoint sont écrits avec PptxGenJS, licence MIT, texte dans `skills/deck/moteur`.

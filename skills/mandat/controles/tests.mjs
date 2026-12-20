// tests.mjs : essais de verifier.mjs et jetons.mjs sur un mandat inventé (Pains Rivière, fictif).
// Une commande : node skills/mandat/controles/tests.mjs   (écrit dans essai/controles-b/ seulement)
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.resolve(ici, "..", "..", "..");
const ESSAI = path.join(racine, "essai", "controles-b");
const lancer = (script, ...args) => { const r = spawnSync(process.execPath, [path.join(ici, script), ...args], { encoding: "utf8" }); return { code: r.status, out: (r.stdout || "") + (r.stderr || ""), lignes: ((r.stdout || "").trim().split("\n")).length }; };

/* ---------------- mandat inventé : tout est faux, rien ne vient d'un vrai client ---------------- */
const PREUVES = `id;énoncé;valeur;unité;période;origine;source;emplacement;extrait;calcul;confiance
P1;Revenus du réseau;4,2;M$;exercice 2026;client;Données Rivière.xlsx;Ventes!B14;;;vérifié
P2;Revenus du réseau;3,7;M$;exercice 2025;client;Données Rivière.xlsx;Ventes!B13;;;vérifié
P3;Part des ventes jetée en magasin;11,4;%;2026;client;Données Rivière.xlsx;Rebuts!D20;;;vérifié
P4;Gaspillage médian du secteur;7,5;%;2025;public;Rapport sectoriel sur le pain;https://exemple.org/rapport-pain consulté le 2026-12-10;"Le gaspillage médian atteint 7,5 % des ventes";;vérifié
P5;Pertes annuelles par le gaspillage;478 800;$;2026;client;Données Rivière.xlsx;Rebuts!F20;;P1 × P3;vérifié
P6;Nombre de magasins;14;magasins;2026;client;Données Rivière.xlsx;Magasins!A1;;;vérifié
P7;Coût de remplacement des fours;320 000;$;2027;public;Fournisseur de fours;https://exemple.org/fours consulté le 2026-12-11;"Un four de boulangerie commerciale coûte autour de 320 000 $ installé";;estimé
`;
const HIST = `statut: approuvé
question: Comment ramener le gaspillage de 11,4 % à 7,5 % chez Pains Rivière ?
réponse: Remplacer les fours, ce qui ferait économiser une partie des 478 800 $ perdus chaque année.
public: conseil d'administration
décision: 320 000 $ avant le 31 mars 2027
# sommaire | Le gaspillage coûte 478 800 $ par an, soit 3,9 points de plus que le secteur | Le gaspillage coûte 478 800 $ par an
preuve: P3, P4, P5
aussi: chiffre
# chiffre | 11,4 % des ventes finissent au rebut, contre 7,5 % dans le secteur | 11,4 % des ventes au rebut
preuve: P3, P4
# graphique | Les revenus ont monté de 0,5 M$ en un an | Les revenus montent de 0,5 M$
preuve: P1, P2
# calendrier | Les fours se changent en trois mois, avant la saison des fêtes | Les fours changés en trois mois
# decisions | Le conseil décide des fours d'ici le 31 mars 2027 | Une décision sur les fours d'ici mars
preuve: P7
# fin | Prochaine rencontre le 14 avril 2027 | Prochaine rencontre
`;
const CONTENU = `titre: Réduire le gaspillage chez Pains Rivière
sous: Rencontre du conseil, mars 2027
client: Pains Rivière
accroche: 478 800 $ par an
source: Données du client, notre analyse

# sommaire | Le gaspillage coûte 478 800 $ par an, soit 3,9 points de plus que le secteur | Le gaspillage coûte 478 800 $ par an
preuve: P3, P4, P5
aussi: chiffre
= 478 800 $ | perdus chaque année en rebuts
- Constat | 11,4 % des ventes sont jetées, contre 7,5 % dans le secteur | alerte
- Cause | Les fours trop vieux cuisent mal | usine
- Gain | Revenir à 7,5 % garde une partie des 478 800 $ | argent

# chiffre | 11,4 % des ventes finissent au rebut, contre 7,5 % dans le secteur | 11,4 % des ventes au rebut
preuve: P3, P4
= 11,4 % | des ventes sont jetées, contre 7,5 % dans le secteur
- Pains Rivière | 11,4 | 7,5

# graphique | Les revenus ont monté de 0,5 M$ en un an | Les revenus montent de 0,5 M$
preuve: P1, P2
~ colonnes | Revenus du réseau | M$ par exercice
@ Données Rivière.xlsx!Ventes!A1:C3
= 0,5 M$ | de revenus en plus

# calendrier | Les fours se changent en trois mois, avant la saison des fêtes | Les fours changés en trois mois
: janv | févr | mars | avr | mai | juin
- Fours | 2-3,5 Test | *4-6 Régime
- Formation | 3-4 Équipes
jalons: 1,9 Comité | 3,4 Fin du test

# decisions | Le conseil décide des fours d'ici le 31 mars 2027 | Une décision sur les fours d'ici mars
preuve: P7
- Remplacer les fours | 320 000 $ | 31 mars 2027 | 7,5 % de rebuts | 11,4 % de rebuts

# fin | Prochaine rencontre le 14 avril 2027 | Prochaine rencontre
- 14 avril 2027 | Choisir le fournisseur
`;

/* ---------------- fabrication de variantes ---------------- */
function fab(nom, { histoire = HIST, preuves = PREUVES, contenu = CONTENU, excel = true } = {}) {
  const d = path.join(ESSAI, nom); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
  if (histoire !== null) fs.writeFileSync(path.join(d, "histoire.txt"), histoire);
  if (preuves !== null) fs.writeFileSync(path.join(d, "preuves.csv"), "\uFEFF" + preuves);
  if (contenu !== null) fs.writeFileSync(path.join(d, "contenu.txt"), contenu);
  if (excel) fs.writeFileSync(path.join(d, "Données Rivière.xlsx"), "faux classeur : seul le nom compte");
  return d;
}
const rempl = (txt, a, b) => { if (!txt.includes(a)) throw new Error("test mal écrit, texte absent : " + a); return txt.replace(a, b); };

/* ---------------- les essais ---------------- */
let ok = 0, ko = 0;
const essai = (nom, f) => { try { const r = f(); if (r === true) { ok++; console.log("  ✓ " + nom); } else { ko++; console.log("  ✗ " + nom + (r ? " : " + r : "")); } } catch (e) { ko++; console.log("  ✗ " + nom + " : exception " + e.message); } };
const dit = (r, re) => re.test(r.out);
let r;

console.log("verifier.mjs");
r = lancer("verifier.mjs", fab("bon"));
essai("le mandat correct donne zéro erreur et le code 0", () => r.code === 0 && !/ERREUR/.test(r.out) || r.out);
essai("un écart calculable est signalé « calculé », pas en erreur", () => dit(r, /calculé .*« 3,9 points » = P3 − P4/) && dit(r, /calculé .*« 0,5 M\$ » = P1 − P2/) || r.out);
essai("la page de calendrier (positions, jalons) ne donne aucune erreur", () => !/ERREUR[^\n]*p\.4/.test(r.out) && !/1,9|3,4|2-3,5/.test(r.out) || r.out);
essai("la sortie tient en 30 lignes au plus", () => r.lignes <= 30);

r = lancer("verifier.mjs", fab("faux-chiffre", { contenu: rempl(CONTENU, "- Constat | 11,4 % des ventes", "- Constat | 14,4 % des ventes") }));
essai("un faux chiffre (14,4 % au lieu de 11,4 %) est attrapé, code 1", () => r.code === 1 && dit(r, /ERREUR[^\n]*« 14,4 % »[^\n]*absent de preuves/) || r.out);

r = lancer("verifier.mjs", fab("faux-chiffre-histoire", { histoire: rempl(HIST, "478 800 $ perdus", "487 800 $ perdus") }));
essai("un faux chiffre dans histoire.txt est attrapé", () => r.code === 1 && dit(r, /histoire\.txt[^\n]*« 487 800 \$ »/) || r.out);

r = lancer("verifier.mjs", fab("public-sans-adresse", { preuves: rempl(PREUVES, "https://exemple.org/rapport-pain consulté le 2026-12-10", "rapport sectoriel, consulté le 2026-12-10") }));
essai("un chiffre public sans adresse web est attrapé", () => r.code === 1 && dit(r, /P4 : chiffre public sans adresse web/) || r.out);

r = lancer("verifier.mjs", fab("public-sans-date", { preuves: rempl(PREUVES, "https://exemple.org/rapport-pain consulté le 2026-12-10", "https://exemple.org/rapport-pain") }));
essai("un chiffre public sans date de consultation est attrapé", () => r.code === 1 && dit(r, /P4 : chiffre public sans date/) || r.out);

r = lancer("verifier.mjs", fab("public-sans-extrait", { preuves: rempl(PREUVES, '"Le gaspillage médian atteint 7,5 % des ventes"', "") }));
essai("un chiffre public sans extrait est attrapé", () => r.code === 1 && dit(r, /P4 : chiffre public sans extrait/) || r.out);

r = lancer("verifier.mjs", fab("histoire-non-approuvee", { histoire: rempl(HIST, "statut: approuvé", "statut: à approuver") }));
essai("une histoire non approuvée avec contenu.txt est attrapée", () => r.code === 1 && dit(r, /histoire\.txt : statut « à approuver »/) || r.out);

r = lancer("verifier.mjs", fab("histoire-seule", { contenu: null, histoire: rempl(HIST, "statut: approuvé", "statut: à approuver") }));
essai("une histoire non approuvée SANS contenu.txt n'est pas une erreur", () => r.code === 0 || r.out);

r = lancer("verifier.mjs", fab("preuve-inexistante", { contenu: rempl(CONTENU, "preuve: P3, P4\n=", "preuve: P3, P99\n=") }));
essai("une preuve citée qui n'existe pas est attrapée", () => r.code === 1 && dit(r, /cite P99/) || r.out);

r = lancer("verifier.mjs", fab("doublon", { preuves: PREUVES + PREUVES.split("\n")[1] + "\n" }));
essai("un numéro de preuve en double est attrapé", () => r.code === 1 && dit(r, /numéro P1 en double/) || r.out);

r = lancer("verifier.mjs", fab("public-faible-titre", { histoire: HIST, contenu: rempl(CONTENU, "# decisions | Le conseil décide des fours d'ici le 31 mars 2027 |", "# decisions | Le conseil décide de 320 000 $ pour les fours |") , preuves: PREUVES }));
essai("un chiffre public « estimé » dans un titre sans le dire est attrapé", () => dit(r, /P7[^\n]*public « estime » dans un titre/) || r.out);

r = lancer("verifier.mjs", fab("public-faible-titre-dit", { histoire: null, contenu: rempl(CONTENU, "# decisions | Le conseil décide des fours d'ici le 31 mars 2027 |", "# decisions | Le conseil décide d'environ 320 000 $ pour les fours |") }));
essai("le même titre avec « environ » passe", () => !dit(r, /dans un titre/) || r.out);

r = lancer("verifier.mjs", fab("colonne-manquante", { preuves: PREUVES.replace(/;confiance/, "").replace(/;vérifié|;estimé/g, "") }));
essai("une colonne manquante dans preuves.csv est attrapée", () => r.code === 1 && dit(r, /colonne\(s\) manquante\(s\) : confiance/) || r.out);

r = lancer("verifier.mjs", fab("valeurs-hors-liste", { preuves: rempl(rempl(PREUVES, "P2;Revenus du réseau;3,7;M$;exercice 2025;client", "P2;Revenus du réseau;;M$;exercice 2025;partenaire"), "P6;Nombre de magasins;14;magasins;2026;client;Données Rivière.xlsx;Magasins!A1;;;vérifié", "P6;Nombre de magasins;14;magasins;2026;client;Données Rivière.xlsx;Magasins!A1;;;sûr") }));
essai("une valeur vide, une origine ou une confiance hors liste sont attrapées", () => dit(r, /P2 : « valeur » est vide/) && dit(r, /origine « partenaire »/) && dit(r, /confiance « sûr »/) || r.out);

r = lancer("verifier.mjs", fab("titre-different", { contenu: rempl(CONTENU, "# chiffre | 11,4 % des ventes finissent au rebut, contre 7,5 % dans le secteur |", "# chiffre | 11,4 % des ventes sont jetées, contre 7,5 % dans le secteur |") }));
essai("un titre différent entre histoire et contenu est attrapé", () => r.code === 1 && dit(r, /Page 2 : titre différent/) || r.out);

r = lancer("verifier.mjs", fab("ordre-change", { contenu: (() => { const p = CONTENU.split("\n\n"); [p[1], p[2]] = [p[2], p[1]]; return p.join("\n\n"); })() }));
essai("un ordre de pages différent est attrapé", () => r.code === 1 && dit(r, /ordre changé/) || r.out);

r = lancer("verifier.mjs", fab("arrondi", { contenu: rempl(CONTENU, "- Constat | 11,4 % des ventes", "- Constat | 11 % des ventes") }));
essai("un arrondi d'affichage (11 % pour 11,4 %) est toléré et signalé", () => r.code === 0 && dit(r, /arrondi[^\n]*« 11 % » ≈ P3/) || r.out);

r = lancer("verifier.mjs", fab("excel-absent", { excel: false }));
essai("une ligne @ vers un Excel qui n'existe pas est attrapée", () => r.code === 1 && dit(r, /Excel « Données Rivière.xlsx » est introuvable/) || r.out);

r = lancer("verifier.mjs", fab("langue", { histoire: null, contenu:
  `titre: Essai
# sommaire | Un levier stratégique robuste : l'amorçage de 1,9 M$ | Un levier robuste
- A | texte — avec tiret long | usine
- B | autre | camion
- C | autre | cle
# cartes | Un impact significatif sur la marge | Impact
- A | texte | 11,4 % | usine
- B | texte | 7,5 % | camion
# cartes | Un impact majeur sur la suite | Impact deux
- A | texte | 11,4 % | usine
- B | texte | 7,5 % | camion
# cartes | Un impact fort sur les ventes | Impact trois
- A | texte | 11,4 % | usine
- B | texte | 7,5 % | camion
# fin | Contexte | Contexte
` }));
essai("la langue donne des alertes sans erreur de langue, code 0 pour les alertes seules", () => dit(r, /deux-points dans le titre/) && dit(r, /« levier strategique »|« levier stratégique »|levier strategique/) && dit(r, /tiret long/) && dit(r, /amorçage/) && dit(r, /sans chiffre/) && dit(r, /3 pages|trois pages|« cartes » de suite/) || r.out);
essai("« 3 types pareils de suite » est signalé", () => dit(r, /3 pages « cartes » de suite/) || r.out);
essai("le mot creux est signalé", () => dit(r, /robuste/) || r.out);

r = lancer("verifier.mjs", fab("titres-pareils", { histoire: null, contenu: `# chiffre | Nous perdons 1 jour | Court un\n= 11,4 % | a\n# cartes | Nous gagnons du temps | Court deux\n- A | b | c | usine\n- B | b | c | usine\n# etapes | Nous livrons plus vite | Court trois\n- Mars | Test | Un\n- Avril | Test | Deux\n# tableau | Les quatre camions | Court\n: a | b\n- x | y\n` }));
essai("trois titres de suite bâtis pareil sont signalés", () => dit(r, /trois titres de suite commencent par « nous »/) || r.out);
essai("un titre étiquette est signalé", () => dit(r, /est une étiquette/) || r.out);

r = lancer("verifier.mjs", fab("pas-de-faux-positif", { histoire: null, preuves: PREUVES, contenu: `# chiffre | La marge brute passe de 27 % à 11,4 % | Marge\npreuve: P3\n= 11,4 % | de rebuts\n# comparer | Deux options pour 14 magasins | Options\n: Option 1 | Option 2\n= 320 000 $ | 0 $ | Coût\n- Délai | 3 mois | 6 mois\n` }));
essai("les nombres d'options, de mois et d'années ne donnent pas d'erreur de fond", () => !dit(r, /« (1|2|3|6|2027) »/) || r.out);

fs.mkdirSync(path.join(ESSAI, "exemple-29-pages"), { recursive: true });
const exemple = path.join(racine, "skills", "deck", "exemple.txt");
if (fs.existsSync(exemple)) {
  fs.copyFileSync(exemple, path.join(ESSAI, "exemple-29-pages", "contenu.txt"));
  const t0 = Date.now(); r = lancer("verifier.mjs", path.join(ESSAI, "exemple-29-pages")); const ms = Date.now() - t0;
  essai(`exemple.txt (29 pages) sans preuves.csv : le dit proprement, sans planter (${ms} ms)`, () => (r.code === 0 || r.code === 1) && dit(r, /preuves\.csv absent/) && !/at file:|Error:|TypeError/.test(r.out) && r.lignes <= 30 || r.out);
} else console.log("  (exemple.txt absent, essai sauté)");

fab("beaucoup-erreurs", { contenu: CONTENU.replace(/11,4/g, "99,1").replace(/7,5/g, "88,2").replace(/478 800/g, "777 777") });
r = lancer("verifier.mjs", path.join(ESSAI, "beaucoup-erreurs"));
essai("beaucoup d'erreurs : 30 lignes au plus et le nombre manquant est dit", () => r.lignes <= 30 && (dit(r, /ligne\(s\) de plus/) || r.lignes < 30) || r.out);

fab("vide-ou-presque", { histoire: null, preuves: null, contenu: null });
r = lancer("verifier.mjs", path.join(ESSAI, "vide-ou-presque"));
essai("un dossier sans fichier est dit proprement", () => r.code === 0 && dit(r, /Rien à vérifier/) || r.out);

const PV = PREUVES + "P8;Service à l'heure;94;%;2025;client;Données Rivière.xlsx;Service!B2;;;vérifié\nP9;Service à l'heure;88;%;2026;client;Données Rivière.xlsx;Service!B3;;;vérifié\n";
const phrase = t => ({ preuves: PV, histoire: null, contenu: `titre: Essai\n\n# cartes | ${t} | Le service recule\npreuve: P1, P5, P8, P9\n- Constat | Le service est suivi chaque mois | alerte\n` });
r = lancer("verifier.mjs", fab("sens-bon", phrase("Le service tombe de 94 % à 88 % en un an")));
essai("« de 94 % à 88 % » dans le bon sens : zéro erreur", () => r.code === 0 || r.out);
r = lancer("verifier.mjs", fab("sens-inverse", phrase("Le service tombe de 88 % à 94 % en un an")));
essai("deux vrais chiffres inversés, avec un verbe de baisse : attrapé", () => r.code === 1 && dit(r, /dit une baisse/) || r.out);
r = lancer("verifier.mjs", fab("sens-inverse-annees", phrase("Le service passe de 88 % à 94 % en un an")));
essai("deux vrais chiffres inversés, sans verbe de sens : attrapé par les périodes", () => r.code === 1 && dit(r, /à l'envers/) || r.out);
r = lancer("verifier.mjs", fab("contre-annee", phrase("Le service est à 94 %, contre 88 % en 2025")));
essai("« contre 88 % en 2025 » alors que 88 % est de 2026 : attrapé", () => r.code === 1 && dit(r, /ne va pas/) || r.out);
r = lancer("verifier.mjs", fab("coincidence", phrase("Les revenus cachent 3,72 M$ de coûts")));
essai("un chiffre égal par hasard à P1 − P5 (sujets différents) n'est pas accepté", () => r.code === 1 && dit(r, /« 3,72 M\$ »[^\n]*absent/) || r.out);

console.log("profil.mjs");
const givrel = path.join(racine, "essai", "Givrel (fictif)", "Données Givrel 2025-2026.xlsx");
if (fs.existsSync(givrel)) {
  r = lancer("profil.mjs", givrel);
  essai("Givrel (850 Ko) : 40 lignes au plus", () => r.code === 0 && r.lignes <= 40 || r.lignes);
  essai("Givrel : le doublon et les 9013 rangées sont vus", () => dit(r, /30 rangée\(s\) en double/) && dit(r, /9013 rangées/) || r.out);
  const rl = lancer("profil.mjs", givrel, "--feuille", "Livraisons");
  essai("Givrel, feuille Livraisons : dates ISO (nombres de série Excel), heures et texte", () => dit(rl, /2024-12-02 → 2026-11-30/) && dit(rl, /heure promise · heure · 06:00/) && dit(rl, /Laval \(4560\)/) && rl.lignes <= 40 || rl.out);
  r = lancer("profil.mjs", givrel, "--feuille", "Clients");
  essai("--feuille Clients : 40 lignes au plus", () => r.lignes <= 40 && dit(r, /segment/) || r.lignes);
}
const csv = path.join(ESSAI, "ventes.csv");
fs.writeFileSync(csv, "\uFEFFdate;région;montant;taux\n2026-01-05;Nord;1 234,50;12,5 %\n05/02/2026;Sud;\"2 000,00\";8 %\n2026-03-01;Nord;;9,1 %\nTotal;;3 234,50;\n");
r = lancer("profil.mjs", csv);
essai("CSV avec BOM, point-virgule et virgule décimale : lu, total réconcilié", () => dit(r, /montant · nombre/) && dit(r, /min 1 234,5/) && dit(r, /= somme de \d+ rangées : montant 3 234,5 ✓/) && dit(r, /date · date/) || r.out);

console.log("jetons.mjs");
// journaux inventés : un message écrit sur deux lignes (compté une fois), un agent, une étape finie par Write, l'autre par Bash
const faux = path.join(ESSAI, "faux-journaux"); fs.rmSync(faux, { recursive: true, force: true });
const mandatFaux = path.join(ESSAI, "Mandats", "Faux"); fs.rmSync(path.join(ESSAI, "Mandats"), { recursive: true, force: true }); fs.mkdirSync(mandatFaux, { recursive: true });
fs.writeFileSync(path.join(mandatFaux, "1-cadrage.md"), "x"); fs.writeFileSync(path.join(mandatFaux, "2-arbre.md"), "x");
const sess = path.join(faux, "C--essai", "sess1"); fs.mkdirSync(path.join(sess, "subagents"), { recursive: true });
const T = n => `2026-12-19T10:00:0${n}.000Z`, mp = mandatFaux.replace(/\\/g, "/");
const ass = (id, n, u, content = []) => JSON.stringify({ type: "assistant", timestamp: T(n), sessionId: "s1", message: { id, role: "assistant", content, usage: { input_tokens: u[0], cache_creation_input_tokens: u[1], cache_read_input_tokens: u[2], output_tokens: u[3] } } });
fs.writeFileSync(path.join(faux, "C--essai", "sess1.jsonl"), [
  JSON.stringify({ type: "user", timestamp: T(0), message: { role: "user", content: "mandat dans " + mp } }),
  ass("m0", 0, [999, 0, 99999, 999]).replace(T(0), "2026-12-19T09:00:00.000Z"),
  ass("m1", 1, [10, 100, 1000, 50], [{ type: "text", text: "secret" }]), ass("m1", 1, [10, 100, 1000, 50], [{ type: "tool_use", name: "Read", input: { file_path: mp + "/x" } }]),
  ass("m2", 2, [20, 0, 2000, 100], [{ type: "tool_use", name: "Write", input: { file_path: mp + "/1-cadrage.md", content: "x" } }]),
  ass("m3", 4, [30, 0, 3000, 200], [{ type: "tool_use", name: "Bash", input: { command: 'cat > "' + mp + '/2-arbre.md" <<EOF' } }]),
  ass("m5", 5, [7, 0, 10, 3]),
].join("\n") + "\n");
fs.writeFileSync(path.join(sess, "subagents", "agent-a1.jsonl"), [JSON.stringify({ type: "user", timestamp: T(3), message: { role: "user", content: "lis " + mp }}), ass("m6", 3, [5, 0, 500, 10])].join("\n") + "\n");
const rj = (() => { const x = spawnSync(process.execPath, [path.join(ici, "jetons.mjs"), mandatFaux], { encoding: "utf8", env: { ...process.env, JETONS_PROJETS: faux } }); return { code: x.status, out: x.stdout + x.stderr }; })();
const ligne = nom => (rj.out.split("\n").find(l => l.startsWith(nom)) || "").split(/\s{2,}|\s(?=\d)/).join(" ");
essai("jetons.mjs : étape 1 = 130 entrée, 3,0 k de cache, 150 sortie, 280 total (message en double compté une fois)", () => /1 Cadrer\s+130\s+3,0 k\s+150\s+280/.test(rj.out) || rj.out);
essai("jetons.mjs : étape 2 compte l'agent et la fin par Bash = 35 entrée, 3,5 k de cache, 210 sortie", () => /2 Arbre MECE\s+35\s+3,5 k\s+210\s+245/.test(rj.out) || rj.out);
essai("jetons.mjs : le message d'avant le mandat est ignoré, le suivant va dans « après »", () => !/999/.test(rj.out) && /Après la dernière étape terminée\s+7\s+10\s+3\s+10/.test(rj.out) || rj.out);
essai("jetons.mjs : explique ce qu'est le total, avec et sans cache, et n'affiche aucun contenu", () => /sans la lecture de cache/.test(rj.out) && /avec cache/.test(rj.out) && !/secret/.test(rj.out) || rj.out);
essai("jetons.mjs : un mandat inconnu est dit proprement", () => { const x = spawnSync(process.execPath, [path.join(ici, "jetons.mjs"), path.join(ESSAI, "bon")], { encoding: "utf8", env: { ...process.env, JETONS_PROJETS: faux } }); return x.status === 0 && /Aucun journal/.test(x.stdout) || x.stdout + x.stderr; });
r = lancer("jetons.mjs", path.join(ESSAI, "bon"));
essai("jetons.mjs sur les vrais journaux : un tableau, sans planter ni contenu (" + r.lignes + " lignes)", () => r.code === 0 && /Jetons du mandat|Journaux introuvables/.test(r.out) && !/Error:|at file:/.test(r.out) || r.out);

/* ---------------- constats et méthodes ---------------- */
const JM = JSON.parse(fs.readFileSync(path.join(ici, "..", "methodes.json"), "utf8")).methodes, JC = JSON.parse(fs.readFileSync(path.join(ici, "..", "constats.json"), "utf8")).constats;
essai("methodes.json : numéros uniques, contenu rempli, besoins connus de constats.json (" + JM.length + " fiches)", () => new Set(JM.map(m => m.id)).size === JM.length && JM.every(m => m.nom && m.contenu.length >= 2 && m.besoins.every(b => JC.some(c => c.besoin === b))));
essai("methodes.mjs : sans argument, la liste ; un besoin, des titres ; un type, le contenu", () => /^Types : /.test(lancer("methodes.mjs").out) && /GRI\d+ · grille · Choisir un logiciel\n/.test(lancer("methodes.mjs", "logiciel").out) && !/ {3}- /.test(lancer("methodes.mjs", "logiciel").out) && / {3}- /.test(lancer("methodes.mjs", "Logiciel", "grilles").out));
essai("methodes.mjs : par numéro, seulement ces fiches ; besoin inconnu dit clairement", () => { const x = lancer("methodes.mjs", "gri1,PLA2").out; return x.split("\n").filter(l => /^[A-Z]{3}\d+ · /.test(l)).length === 2 && /Besoin inconnu : patate/.test(lancer("methodes.mjs", "patate").out); });

console.log(`\n${ok} réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);

// verifier.mjs : contrôle un mandat (histoire.txt, preuves.csv, contenu.txt).
// Usage : node verifier.mjs "<dossier du mandat>"   Code de sortie : 0 sans erreur, 1 avec erreur.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lireCsvTexte, nombreDe, normaliser } from "./commun.mjs";

const MAX_LIGNES = 30;
const dossier = process.argv[2];
if (!dossier || !fs.existsSync(dossier) || !fs.statSync(dossier).isDirectory()) { console.log('Usage : node verifier.mjs "<dossier du mandat>"'); process.exit(2); }
const lire = nom => { const p = path.join(dossier, nom); return fs.existsSync(p) ? fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "") : null; };

/* Les constats : { g: gravité (plus petit = plus grave), cat: "erreur"|"alerte"|"info", txt } */
const constats = [];
const err = (g, txt) => constats.push({ g, cat: "erreur", txt });
const alerte = (g, txt) => constats.push({ g: 50 + g, cat: "alerte", txt });
const info = (txt) => constats.push({ g: 90, cat: "info", txt });
const court = (s, n = 60) => { s = String(s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

/* ================================================================ lecture des fichiers texte */
const TYPES = ["sommaire", "chiffre", "graphique", "comparer", "avantapres", "cartes", "etapes", "calendrier", "tableau", "causes", "decisions", "matrice", "citation", "image", "fin", "blanche"];
const CLES_IGNOREES = new Set(["source", "logo", "intercalaires", "style", "fichier", "unité", "unite", "jalons", "axes", "accent", "statut", "bulle", "repère", "repere", "actuel", "preuve", "aussi", "public"]);

function lireDeck(txt, nomFichier) {
  const d = { fichier: nomFichier, cles: {}, pages: [], entete: [] };
  let page = null;
  txt.split(/\r?\n/).forEach((brut, i) => {
    const l = brut.trim(); if (!l) return;
    const num = i + 1;
    if (/^##(?!#)\s*/.test(l)) { if (page) page.fin = true; d.section = l.replace(/^##\s*/, ""); return; }
    if (/^#\s/.test(l)) {
      const [type, titre, courtT] = l.slice(2).split("|").map(s => s.trim());
      if (normaliser(type) === "type de page") return; // ligne modèle
      page = { n: d.pages.length + 1, type: normaliser(type || ""), titre: titre || "", court: courtT || "", lignes: [], preuves: [], ligne: num };
      d.pages.push(page); return;
    }
    if (l.startsWith("//")) { (page ? page.lignes : d.entete).push({ k: "note", t: l.slice(2).trim(), num }); return; }
    const cle = l.match(/^([A-Za-zÀ-ÿ' ]{2,20}):\s*(.*)$/);
    if (cle && !/^[-=>~:@]/.test(l)) {
      const k = normaliser(cle[1]).trim(), v = cle[2];
      if (k === "preuve") { if (page) page.preuves.push(...(v.match(/\bP\d+\b/gi) || []).map(x => x.toUpperCase())); else d.cles.preuve = v; return; }
      if (page) page.lignes.push({ k: "cle", cle: k, t: v, num }); else { d.cles[k] = v; d.entete.push({ k: "cle", cle: k, t: v, num }); }
      return;
    }
    const prefixe = l[0], reste = l.slice(1).trim();
    const k = prefixe === "-" ? "rang" : prefixe === "=" ? "gros" : prefixe === ">" ? "message" : prefixe === "~" ? "graph" : prefixe === ":" ? "enteteCol" : prefixe === "@" ? "excel" : "autre";
    (page ? page.lignes : d.entete).push({ k, t: k === "autre" ? l : reste, num });
  });
  return d;
}

const histoireTxt = lire("histoire.txt"), contenuTxt = lire("contenu.txt"), preuvesTxt = lire("preuves.csv");
if (histoireTxt === null && contenuTxt === null && preuvesTxt === null) { console.log("Rien à vérifier : ni histoire.txt, ni preuves.csv, ni contenu.txt dans ce dossier."); process.exit(0); }
const histoire = histoireTxt !== null ? lireDeck(histoireTxt, "histoire.txt") : null;
const contenu = contenuTxt !== null ? lireDeck(contenuTxt, "contenu.txt") : null;

/* ================================================================ preuves.csv */
const COLS = ["id", "enonce", "valeur", "unite", "periode", "origine", "source", "emplacement", "extrait", "calcul", "confiance"];
const COLS_AFF = { id: "id", enonce: "énoncé", valeur: "valeur", unite: "unité", periode: "période", origine: "origine", source: "source", emplacement: "emplacement", extrait: "extrait", calcul: "calcul", confiance: "confiance" };
const CONF = ["verifie", "une seule source", "estime", "hypothese"];
const preuves = new Map();
let csvOk = false;
const multUnite = u => { u = String(u).trim(); return /^(G\$|Md\$|milliards?)/i.test(u) ? 1e9 : /^(M\$|millions?)/i.test(u) ? 1e6 : /^(k\$|milliers?)/i.test(u) ? 1e3 : 1; };

if (preuvesTxt !== null) {
  const { rangees } = lireCsvTexte(preuvesTxt, ";");
  const entete = (rangees[0] || []).map(s => normaliser(s).trim());
  const manque = COLS.filter(c => !entete.includes(c));
  if (manque.length) err(5, `preuves.csv : colonne(s) manquante(s) : ${manque.map(c => COLS_AFF[c]).join(", ")}. Colonnes attendues, séparées par des point-virgules : ${COLS.map(c => COLS_AFF[c]).join(";")}`);
  else {
    csvOk = true;
    const idx = Object.fromEntries(COLS.map(c => [c, entete.indexOf(c)]));
    const requis = ["id", "enonce", "valeur", "unite", "periode", "origine", "source", "emplacement", "confiance"];
    rangees.slice(1).forEach((r, i) => {
      if (!r.some(x => x.trim())) return;
      const ligne = i + 2, get = c => (r[idx[c]] ?? "").trim();
      if (r.length !== entete.length) err(6, `preuves.csv ligne ${ligne} : ${r.length} champs au lieu de ${entete.length}. Mettre des guillemets doubles autour d'un champ qui contient un point-virgule.`);
      const id = get("id").toUpperCase();
      for (const c of requis) if (!get(c)) err(6, `preuves.csv ${id || "ligne " + ligne} : « ${COLS_AFF[c]} » est vide. Le remplir.`);
      const origine = normaliser(get("origine")), conf = normaliser(get("confiance"));
      if (get("origine") && !["client", "public"].includes(origine)) err(6, `preuves.csv ${id} : origine « ${get("origine")} » inconnue. Écrire client ou public.`);
      if (get("confiance") && !CONF.includes(conf)) err(6, `preuves.csv ${id} : confiance « ${get("confiance")} » inconnue. Écrire vérifié, une seule source, estimé ou hypothèse.`);
      if (origine === "public") {
        const emp = get("emplacement");
        if (!/https?:\/\/\S+|www\.\S+/i.test(emp)) err(3, `preuves.csv ${id} : chiffre public sans adresse web. Mettre l'adresse de la page dans « emplacement ».`);
        if (!/\d{4}-\d{2}-\d{2}|\d{1,2}[ \/]\w+\.?[ \/]\d{4}|consult/i.test(emp.replace(/https?:\/\/\S+/gi, ""))) err(3, `preuves.csv ${id} : chiffre public sans date de consultation. Ajouter « consulté le AAAA-MM-JJ » dans « emplacement ».`);
        if (!get("extrait")) err(3, `preuves.csv ${id} : chiffre public sans extrait. Copier la phrase de la page d'origine dans « extrait ».`);
      }
      if (id) {
        if (preuves.has(id)) err(4, `preuves.csv : numéro ${id} en double (lignes ${preuves.get(id).ligne} et ${ligne}). Donner un numéro différent à chacune.`);
        else {
          const v = nombreDe(get("valeur")), u = get("unite"), m = multUnite(u), pct = /%/.test(u) || /pourcent/i.test(u);
          const set = new Set(); if (v !== null) { set.add(Math.abs(v)); if (m !== 1) set.add(Math.abs(v * m)); if (pct) { set.add(Math.abs(v / 100)); if (Math.abs(v) <= 1) set.add(Math.abs(v * 100)); } }
          preuves.set(id, { id, ligne, v, unite: u, enonce: get("enonce"), periode: get("periode"), brut: get("valeur"), set: [...set], origine, conf, pct });
        }
      }
    });
  }
}

/* ================================================================ chiffres dans un texte */
const MOIS = "janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre";
const MOIS_AB = "janv|févr|fevr|avr|juil|sept|oct|nov|déc|dec";
const RE_NUM = new RegExp("(?<![\\p{L}\\d.,/_-])(?:[-−–+])?(\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+(?!\\d)|\\d+)(?:[.,](\\d+))?(?:[ \\u00a0\\u202f]?(%|k\\$|M\\$|G\\$|Md\\$|\\$|M(?![\\p{L}])|k(?![\\p{L}$])|millions?|milliards?|mille(?![\\p{L}])|pts?(?![\\p{L}])|points?(?![\\p{L}])|fois(?![\\p{L}])|x(?![\\p{L}])|jours?(?![\\p{L}])|semaines?(?![\\p{L}])|mois(?![\\p{L}])|ans?(?![\\p{L}])|heures?(?![\\p{L}])|h(?![\\p{L}])|minutes?(?![\\p{L}])|min(?![\\p{L}])))?(?![\\p{L}\\d])", "giu");
function nettoyer(t) {
  const blanc = m => " ".repeat(m.length);
  return t.replace(/https?:\/\/\S+|\S+@\S+\.\S+/g, blanc).replace(/\*\*|__|\[\[|\]\]/g, "  ")
    .replace(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\b\d{1,2}\s?[h:]\s?\d{2}\b/g, blanc)
    .replace(new RegExp(`\\b\\d{1,2}(?:er)?\\s+(?:${MOIS}|(?:${MOIS_AB})\\.?)(?![\\p{L}])(?:\\s+\\d{2,4})?`, "giu"), blanc)
    .replace(new RegExp(`(?:${MOIS}|(?:${MOIS_AB})\\.?)\\s+\\d{2,4}\\b`, "giu"), blanc)
    .replace(/\b(?:option|scénario|scenario|étape|etape|phase|page|lot|niveau|pilier|axe|levier|hypothèse|hypothese|piste|choix|critère|critere|annexe|figure|tableau|graphique|diapo|section|partie|semaine|trimestre|t|q|s|p|fy|v)\s?\d+\b/giu, blanc)
    .replace(/(?<![\p{L}\d])[TQSP]\d{1,2}\b/gu, blanc);
}
const SCALES = [[/^(G\$|Md\$|milliards?)$/i, 1e9], [/^(M\$|M|millions?)$/i, 1e6], [/^(k\$|k|mille)$/i, 1e3]];
function chiffresDe(txt) {
  const t = nettoyer(txt), out = [];
  for (const m of t.matchAll(RE_NUM)) {
    const entier = m[1].replace(/[ \u00a0\u202f]/g, ""), frac = m[2] || "", u = m[3] || "";
    const x = Number(frac ? `${entier}.${frac}` : entier), d = frac.length;
    let echelle = 1, pct = false, duree = false, bare = !u;
    if (u === "%" || /^pts?$|^points?$/i.test(u)) { pct = true; echelle = 0.01; }
    else for (const [re, e] of SCALES) if (re.test(u)) { echelle = e; break; }
    if (/^(jours?|semaines?|mois|ans?|heures?|h|minutes?|min)$/i.test(u)) { duree = true; bare = true; }
    if (/^(fois|x)$/i.test(u)) bare = true;
    const entierSimple = d === 0 && !/[ \u00a0\u202f]/.test(m[1]);
    if (bare && d === 0 && x <= (duree ? 100 : 10)) continue;
    if (!u && entierSimple && x >= 1900 && x <= 2100) continue;
    if (duree && d === 0 && x <= 100) continue;
    if (m[0].trim().startsWith("0") && x === 0 && !u) continue;
    const debut = m.index, aff = m[0].trim();
    out.push({ aff, x, d, echelle, pct, ctx: court(txt.slice(Math.max(0, debut - 20), debut + m[0].length + 20), 56) });
  }
  return out;
}

/* ================================================================ comparaison avec les preuves */
const proche = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const arrondi = (v, d) => Number(Math.abs(v).toFixed(d));
function correspond(tok, liste) {
  const abs = new Set([tok.x * tok.echelle, tok.x]); if (tok.pct) abs.add(tok.x / 100);
  const exact = [], arr = [];
  for (const p of liste) {
    if (p.set.some(pv => [...abs].some(tv => proche(pv, tv)))) { exact.push(p); continue; }
    const echelles = new Set([tok.echelle, 1]); if (tok.pct) echelles.add(0.01);
    if (p.set.some(pv => [...echelles].some(s => proche(arrondi(pv / s, tok.d), tok.x) && Math.abs(pv / s - tok.x) <= 0.05 * Math.abs(tok.x)))) arr.push(p);
  }
  return { exact, arr };
}
/* mots communs à deux énoncés : sans lien entre les deux, un calcul qui tombe juste est une coïncidence */
const VIDES = new Set("dans avec pour sans plus moins total totale annuel annuelle hausse baisse part nombre moyen moyenne autres entre chez leur leurs sous cette client clients gain".split(" "));
const motsDe = e => new Set(normaliser(e).split(/[^a-z0-9]+/).filter(m => m.length >= 4 && !/^\d+$/.test(m) && !VIDES.has(m)).map(m => m.replace(/[sx]$/, "")));
const lies = (a, b) => { const B = motsDe(b.enonce); return [...motsDe(a.enonce)].some(m => B.has(m)); };
const argent = u => /\$/.test(String(u));
/* écart, somme, variation ou part entre deux preuves de même nature et qui parlent de la même chose */
function calcules(tok, citees) {
  const enArgent = tok.aff.includes("$");
  const colle = cv => proche(cv, tok.x) || proche(arrondi(cv, tok.d), tok.x);
  for (let i = 0; i < citees.length; i++) for (let j = 0; j < citees.length; j++) {
    if (i === j) continue;
    const a = citees[i], b = citees[j]; if (a.v === null || b.v === null || a.pct !== b.pct || argent(a.unite) !== argent(b.unite) || !(lies(a, b) || a.origine !== b.origine)) continue; // client contre public : comparaison permise
    const ma = a.pct ? 1 : multUnite(a.unite), A = Math.abs(a.v * ma), B = Math.abs(b.v * (b.pct ? 1 : multUnite(b.unite)));
    const montants = [[`${a.id} − ${b.id}`, A - B], ...(i < j ? [[`${a.id} + ${b.id}`, A + B]] : [])];
    const ratios = B ? [[`variation ${a.id} / ${b.id}`, A / B - 1], [`part ${a.id} / ${b.id}`, A / B], ...(i < j ? [[`part ${a.id} / (${a.id} + ${b.id})`, A / (A + B)]] : [])] : [];
    for (const [nom, val] of montants) {
      if (enArgent !== argent(a.unite) && !(tok.echelle === 1 && !tok.pct)) continue;
      if (tok.pct && !a.pct) continue;
      const m = Math.abs(val), c = a.pct ? [m, m * 100] : [m / (tok.echelle || 1), ...(tok.echelle === 1 ? [m / ma] : [])];
      if (c.some(colle)) return nom;
    }
    if (enArgent) continue;
    for (const [nom, val] of ratios) if (tok.pct ? colle(Math.abs(val) * 100) : tok.d > 0 && colle(Math.abs(val))) return nom;
  }
  return null;
}

/* sens d'une variation : « tombe de 88 à 94 », ou les deux années inversées */
const NB = "([\\d][\\d \\u00a0\\u202f]*(?:,\\d+)?)\\s?(%|M\\$|k\\$|\\$|jours?|points?)?";
const RE_DEA = new RegExp(`(?<![\\p{L}])(?:de|du|d')\\s+${NB}\\s+à\\s+${NB}(?![\\p{L}\\d])`, "giu"), RE_CONTRE = new RegExp(`contre\\s+${NB}[^.;|]{0,12}?\\sen\\s+(20\\d\\d)`, "giu");
const BAISSE = /(tomb|baiss|recul|chut|diminu|descend|réduit|réduis|fond(?:ent|re)? )\p{L}*/giu, HAUSSE = /(mont(?:e|ent|é|er)(?!\p{L})|augment|grimp|progress|hauss|cro[iî]t|croiss)\p{L}*/giu;
const anneeDe = p => { const l = [...new Set(String(p.periode).match(/20\d\d/g) || [])]; return l.length === 1 ? +l[0] : null; };
function verifierSens(page, texte, lieu) {
  const lire1 = (n, u) => Number(n.replace(/[ \u00a0\u202f]/g, "").replace(",", ".")), prs = (n, u) => {
    const tok = chiffresDe(`${n.trim()} ${u || ""}`.trim())[0]; if (!tok) return [];
    const cit = (page ? page.preuves : []).map(id => preuves.get(id)).filter(Boolean); const m = correspond(tok, cit); return [...m.exact, ...m.arr]; };
  for (const m of texte.matchAll(RE_DEA)) {
    const ua = m[2] || m[4], A = lire1(m[1]), B = lire1(m[3]); if (!isFinite(A) || !isFinite(B) || A === B || (m[2] && m[4] && m[2] !== m[4])) continue;
    const avant = texte.slice(Math.max(0, m.index - 70), m.index).split(/[.;|,]/).pop(), bas = [...avant.matchAll(BAISSE)].at(-1)?.index ?? -1, haut = [...avant.matchAll(HAUSSE)].at(-1)?.index ?? -1;
    if (bas > haut && A < B) { err(1, `${lieu} : « ${court(m[0], 40)} » dit une baisse, mais le deuxième chiffre est plus grand. Les deux chiffres sont peut-être inversés.`); continue; }
    if (haut > bas && A > B) { err(1, `${lieu} : « ${court(m[0], 40)} » dit une hausse, mais le deuxième chiffre est plus petit. Les deux chiffres sont peut-être inversés.`); continue; }
    const couples = prs(m[1], ua).flatMap(a => prs(m[3], m[4] || ua).filter(b => b !== a && lies(a, b)).map(b => [a, b])).map(([a, b]) => [a, b, anneeDe(a), anneeDe(b)]).filter(q => q[2] && q[3] && q[2] !== q[3]);
    if (couples.length && couples.every(q => q[2] > q[3])) err(1, `${lieu} : « ${court(m[0], 40)} » est à l'envers : ${couples[0][0].id} date de ${couples[0][2]} et ${couples[0][1].id} de ${couples[0][3]}.`);
  }
  for (const m of texte.matchAll(RE_CONTRE)) {
    const l = prs(m[1], m[2]).map(p => [p, anneeDe(p)]).filter(q => q[1]);
    if (l.length && l.every(q => q[1] !== +m[3])) err(1, `${lieu} : « ${court(m[0], 40)} » ne va pas : ${l[0][0].id} est un chiffre de ${l[0][1]}.`);
  }
}

const FAIBLE = /estim|environ|selon|une seule source|source unique|hypoth|près de|pres de|autour de|~|≈|approximativ|d'après/i;
function verifierChiffres(deck) {
  if (!deck) return;
  const toutes = [...preuves.values()];
  const nomPage = p => `${deck.fichier} p.${p.n} « ${court(p.court || p.titre, 38)} »`;
  const aVerifier = [];
  const ajouter = (page, texte, titre) => { for (const tok of chiffresDe(texte)) aVerifier.push({ page, tok, titre, texte }); };
  // en-tête
  for (const e of deck.entete) if (e.k === "cle" && !CLES_IGNOREES.has(e.cle) || e.k === "note" || (e.k !== "cle" && e.k !== "autre")) aVerifier.push(...chiffresDe(e.t).map(tok => ({ page: null, tok, titre: e.cle === "accroche" || e.cle === "titre", texte: e.t })));
  for (const p of deck.pages) {
    ajouter(p, p.titre, true); if (p.court && p.court !== p.titre) ajouter(p, p.court, true);
    const sommaire = p.type === "sommaire";
    for (const l of p.lignes) {
      if (l.k === "cle" && CLES_IGNOREES.has(l.cle)) continue;
      if (l.k === "excel") { verifierExcel(deck, p, l); continue; }
      if (l.k === "enteteCol" || l.k === "graph") continue;
      if (p.type === "calendrier" || p.type === "matrice") { if (l.k === "rang") continue; }
      let t = l.t;
      if (p.type === "etapes" && l.k === "rang") t = t.split("|").slice(1).join("|");
      for (const tok of chiffresDe(t)) aVerifier.push({ page: p, tok, titre: sommaire, texte: l.t });
    }
  }
  if (csvOk) for (const p of deck.pages) for (const t of new Set([p.titre, p.court, ...p.lignes.filter(l => ["rang", "gros", "message", "note"].includes(l.k) || !["cle", "excel", "enteteCol", "graph"].includes(l.k)).map(l => l.t)])) if (t) verifierSens(p, t, nomPage(p));
  const dejaVu = new Set();
  for (const { page, tok, titre } of aVerifier) {
    const cles = page ? page.preuves.map(id => preuves.get(id)).filter(Boolean) : [];
    const lieu = page ? nomPage(page) : `${deck.fichier} (en-tête)`;
    const cle = lieu + "|" + tok.aff; if (dejaVu.has(cle)) continue; dejaVu.add(cle);
    if (!csvOk) continue;
    let m = correspond(tok, cles); let trouve = m.exact.length ? m.exact : null, approx = m.arr;
    if (!trouve) { const g = correspond(tok, toutes); trouve = g.exact.length ? g.exact : null; approx = approx.length ? approx : g.arr; }
    if (trouve) {
      const faibles = trouve.filter(p => p.origine === "public" && ["une seule source", "estime", "hypothese"].includes(p.conf));
      if (titre && faibles.length === trouve.length && !FAIBLE.test(page ? `${page.titre} ${page.court}` : tok.ctx)) err(7, `${lieu} : « ${tok.aff} » (${faibles[0].id}) est un chiffre public « ${faibles[0].conf} » dans un titre ou le sommaire. Le dire dans la phrase (« selon… », « environ ») ou le sortir du titre.`);
      continue;
    }
    const calc = cles.length >= 2 ? calcules(tok, cles) : null;
    if (calc) { info(`calculé ${lieu} : « ${tok.aff} » = ${calc}${titre ? ". Dans un titre : confirmer que c'est bien ce calcul" : ""}`); continue; }
    if (approx.length) { info(`arrondi ${lieu} : « ${tok.aff} » ≈ ${approx[0].id} (${approx[0].brut} ${approx[0].unite}). À garder si l'arrondi est voulu.`); continue; }
    err(1, `${lieu} : « ${tok.aff} » (${tok.ctx}) absent de preuves.csv. Ajouter la preuve ou corriger le chiffre.`);
  }
}
function verifierExcel(deck, p, l) {
  const m = l.t.match(/^(.*?)!/); if (!m) return;
  const nom = m[1].trim(); if (!nom) return;
  const essais = [path.resolve(dossier, nom), path.resolve(nom)];
  if (!essais.some(e => fs.existsSync(e))) err(2, `${deck.fichier} p.${p.n} : le fichier Excel « ${nom} » est introuvable (ligne @). Le copier dans le dossier du mandat.`);
}

/* ================================================================ contrôles de structure */
function verifierPreuvesCitees(deck) {
  if (!deck) return;
  for (const p of deck.pages) for (const id of p.preuves) if (csvOk && !preuves.has(id)) err(2, `${deck.fichier} p.${p.n} « ${court(p.court || p.titre, 38)} » cite ${id}, qui n'existe pas dans preuves.csv. Corriger le numéro ou ajouter la preuve.`);
}
const sansPreuvesDeck = [histoire, contenu].filter(Boolean).some(d => d.pages.some(p => p.preuves.length)) || histoire !== null;
if (preuvesTxt === null && (contenu || histoire)) {
  const n = [contenu, histoire].filter(Boolean).reduce((s, d) => s + d.pages.reduce((a, p) => a + chiffresDe([p.titre, ...p.lignes.filter(l => !["note", "enteteCol", "graph"].includes(l.k)).map(l => l.t)].join(" \n ")).length, 0), 0);
  const msg = `preuves.csv absent : ${n} chiffre(s) trouvé(s) dans le texte, aucun n'a pu être comparé. Écrire preuves.csv (étape 3) avant de contrôler.`;
  if (sansPreuvesDeck) err(1, msg); else alerte(0, msg + " (deck libre : pas bloquant)");
}
verifierPreuvesCitees(histoire); verifierPreuvesCitees(contenu);
verifierChiffres(histoire); verifierChiffres(contenu);

if (contenu && histoire) {
  const st = normaliser(histoire.cles.statut || "").trim();
  if (st !== "approuve") err(0, `histoire.txt : statut « ${histoire.cles.statut || "absent"} » alors que contenu.txt existe. Faire approuver l'histoire, puis écrire « statut: approuvé ».`);
  const a = histoire.pages, b = contenu.pages, norm = s => normaliser(s).replace(/\s+/g, " ").trim();
  if (a.length !== b.length) err(2, `histoire.txt a ${a.length} pages et contenu.txt en a ${b.length}. Les deux doivent avoir les mêmes pages dans le même ordre.`);
  let diff = 0;
  for (let i = 0; i < Math.min(a.length, b.length) && diff < 3; i++) {
    if (norm(a[i].titre) !== norm(b[i].titre) || (a[i].court && b[i].court && norm(a[i].court) !== norm(b[i].court))) {
      diff++;
      const ailleurs = b.findIndex(x => norm(x.titre) === norm(a[i].titre));
      err(2, `Page ${i + 1} : titre différent. histoire « ${court(a[i].titre, 45)} » / contenu « ${court(b[i].titre, 45)} »${ailleurs >= 0 ? ` (ce titre est à la page ${ailleurs + 1} du contenu : ordre changé)` : ""}. Les aligner.`);
    }
  }
} else if (histoire && !contenu) {
  const st = normaliser(histoire.cles.statut || "").trim();
  if (!st) alerte(0, "histoire.txt : ligne « statut: » absente. Écrire « statut: à approuver » ou « statut: approuvé ».");
}
for (const d of [histoire, contenu].filter(Boolean)) for (const p of d.pages) if (p.type && !TYPES.includes(p.type)) alerte(1, `${d.fichier} p.${p.n} : type de page « ${p.type} » inconnu. Types : ${TYPES.join(", ")}.`);

/* ================================================================ langue (avertissements) */
function motsInterdits() {
  const f = path.join(path.dirname(fileURLToPath(import.meta.url)), "mots-interdits.txt");
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, "utf8").split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith("#"));
}
const MOTS = motsInterdits().map(m => ({ m, re: new RegExp(`(?<![\\p{L}\\d])${normaliser(m).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]")}(?![\\p{L}\\d])`, "u") }));
const ADJ = /\b(significati(?:f|ve|fs|ves)|important(?:e|s|es)?|consid[ée]rables?|substanti(?:el|elle|els|elles)|major(?:e|s|es)?|notables?|massi(?:f|ve|fs|ves)|forte|fortes|fortement|[ée]normes?|exceptionnel(?:le|s|les)?|remarquables?|incroyables?|excellent(?:e|s|es)?|spectaculaires?|dramatiques?|colossal(?:e|aux|es)?|r[ée]el(?:le|s|les)? potentiel)\b/iu;
const ETIQUETTES = /^(contexte|introduction|enjeux?|analyse|synth[èe]se|r[ée]sum[ée]|conclusions?|prochaines [ée]tapes|annexes?|aper[çc]u|vue d'ensemble|pr[ée]sentation|objectifs?|m[ée]thode|m[ée]thodologie|recommandations?|constats?|situation actuelle|d[ée]marche)\b/iu;
const MOTS_LIENS = new Set(["le", "la", "les", "un", "une", "des", "de", "du", "d", "l", "en", "a", "au", "aux", "pour", "et", "ce", "cette", "sur", "dans", "par", "ces", "son", "sa", "ses", "si", "plus", "pas", "ne", "n", "que", "qui", "se", "s", "est"]);
const mots = s => normaliser(s).replace(/[’']/g, " ").split(/[^a-z0-9]+/).filter(Boolean);

function langue(deck) {
  const pages = deck.pages, nom = p => `${deck.fichier} p.${p.n} « ${court(p.court || p.titre, 38)} »`;
  const sansFin = pages.filter(p => !["fin"].includes(p.type));
  for (const p of pages) {
    const titres = [p.titre, p.court].filter((t, i, a) => t && a.indexOf(t) === i);
    // 2. deux-points ; 3. tirets longs
    for (const t of titres) {
      if (/:/.test(t.replace(/\d:\d/g, ""))) alerte(2, `${nom(p)} : deux-points dans le titre « ${court(t, 50)} ». Faire une phrase qui dit la conclusion.`);
      if (/[—–]|\s-\s/.test(t.replace(/\d[–-]\d/g, ""))) alerte(3, `${nom(p)} : tiret long dans le titre « ${court(t, 50)} ». Utiliser une virgule ou deux phrases.`);
    }
    const texteLibre = p.lignes.filter(l => ["gros", "message", "rang", "autre", "note"].includes(l.k) && !(p.type === "calendrier" || p.type === "matrice") && l.k !== "note");
    for (const l of texteLibre) if (/[—–]/.test(l.t.replace(/\d[–]\d/g, "")) && !/^\d/.test(l.t)) alerte(4, `${nom(p)} : tiret long dans « ${court(l.t, 50)} ». Utiliser une virgule ou deux phrases.`);
    // 1. mots creux
    const zones = [["titre", p.titre], ["titre court", p.court], ...texteLibre.map(l => ["texte", l.t])];
    const vus = new Set();
    for (const [z, t] of zones) { const nt = normaliser(t); for (const { m, re } of MOTS) if (re.test(nt) && !vus.has(m)) { vus.add(m); alerte(1, `${nom(p)} : « ${m} » dans le ${z} (${court(t, 50)}). Dire la chose concrète à la place.`); } }
    // 5. adjectif sans chiffre
    if (p.titre && !/\d/.test(p.titre)) { const a = p.titre.match(ADJ); if (a) alerte(5, `${nom(p)} : « ${a[0]} » sans chiffre dans le titre. Mettre le chiffre qui le prouve, ou enlever l'adjectif.`); }
    // 6. titre sans conclusion
    if (p.titre && !["fin", "blanche", "image", "citation"].includes(p.type)) {
      const n = mots(p.titre).length, aChiffre = /\d/.test(p.titre);
      if (!aChiffre && (n <= 3 || (ETIQUETTES.test(p.titre.trim()) && n <= 6))) alerte(4, `${nom(p)} : « ${court(p.titre, 50)} » est une étiquette, pas une conclusion. Écrire la phrase qu'on veut faire retenir.`);
    }
    // 9. amorçage
    for (const [, t] of zones) if (/amor[cç]age/i.test(t)) { alerte(6, `${nom(p)} : « amorçage » trouvé. Écrire seed ou pre-seed.`); break; }
    // 8. titre court trop long
    if (p.court && p.court.length > 60) alerte(6, `${nom(p)} : titre court de ${p.court.length} caractères (60 au plus). Le raccourcir.`);
  }
  // 3 titres de suite bâtis pareil
  const cle = t => { const w = mots(t); return { deux: w.slice(0, 2).join(" "), un: MOTS_LIENS.has(w[0]) ? null : w[0], fin: w.slice(-2).join(" ") }; };
  const ks = sansFin.filter(p => !["blanche"].includes(p.type)).map(p => ({ p, k: cle(p.titre) }));
  for (let i = 0; i + 2 < ks.length; i++) {
    const [a, b, c] = [ks[i], ks[i + 1], ks[i + 2]];
    const meme = (f) => f(a.k) && f(a.k) === f(b.k) && f(b.k) === f(c.k);
    const quoi = meme(k => k.deux) ? `commencent par « ${a.k.deux} »` : meme(k => k.un) ? `commencent par « ${a.k.un} »` : meme(k => k.fin) && a.k.fin.includes(" ") ? `finissent par « ${a.k.fin} »` : null;
    if (quoi) { alerte(3, `${deck.fichier} p.${a.p.n} à ${c.p.n} : trois titres de suite ${quoi}. Varier la construction.`); i += 2; }
  }
  // 4. toujours 3 points
  const LISTES = ["sommaire", "cartes", "etapes", "decisions", "causes", "comparer"];
  const listes = pages.filter(p => LISTES.includes(p.type)).map(p => p.lignes.filter(l => l.k === "rang").length).filter(n => n > 0);
  if (listes.length >= 4 && listes.filter(n => n === 3).length / listes.length >= 0.75) alerte(2, `${deck.fichier} : ${listes.filter(n => n === 3).length} listes sur ${listes.length} ont exactement 3 points. Garder le nombre que la matière demande.`);
  // 7. même type 3 fois de suite
  for (let i = 0; i + 2 < pages.length; i++) if (pages[i].type && pages[i].type === pages[i + 1].type && pages[i].type === pages[i + 2].type) {
    let j = i + 2; while (j + 1 < pages.length && pages[j + 1].type === pages[i].type) j++;
    alerte(3, `${deck.fichier} p.${pages[i].n} à ${pages[j].n} : ${j - i + 1} pages « ${pages[i].type} » de suite. Changer le type d'une page (voir « aussi »).`); i = j;
  }
}
const pourLangue = contenu || histoire;
if (pourLangue) {
  langue(pourLangue);
  for (const e of pourLangue.entete) if (e.k === "cle" && ["accroche", "titre", "sous"].includes(e.cle) && /amor[cç]age/i.test(e.t)) alerte(6, `${pourLangue.fichier} : « amorçage » trouvé. Écrire seed ou pre-seed.`);
}

/* ================================================================ sortie */
const ordre = c => c.g, nbE = constats.filter(c => c.cat === "erreur").length, nbA = constats.filter(c => c.cat === "alerte").length;
const nbArr = constats.filter(c => c.cat === "info" && c.txt.startsWith("arrondi")).length, nbCalc = constats.filter(c => c.cat === "info" && c.txt.startsWith("calculé")).length;
const trie = constats.map((c, i) => ({ ...c, i })).sort((a, b) => ordre(a) - ordre(b) || a.i - b.i);
const fichiers = [histoire && "histoire.txt", preuvesTxt !== null && `preuves.csv (${preuves.size} preuves)`, contenu && `contenu.txt (${contenu.pages.length} pages)`].filter(Boolean).join(", ");
const sortie = [`${nbE ? "ÉCHEC" : "OK"} · ${nbE} erreur(s) · ${nbA} alerte(s) de langue · ${nbCalc} calculé(s) · ${nbArr} arrondi(s) · ${fichiers}`];
const lignes = trie.map(c => `${c.cat === "erreur" ? "ERREUR" : c.cat === "alerte" ? "alerte" : "info  "} ${c.txt}`);
const place = MAX_LIGNES - 1;
if (lignes.length <= place) sortie.push(...lignes);
else { sortie.push(...lignes.slice(0, place - 1), `… ${lignes.length - place + 1} ligne(s) de plus (${Math.max(0, nbE - lignes.slice(0, place - 1).filter(l => l.startsWith("ERREUR")).length)} erreur(s) non montrée(s)). Corriger les premières, puis relancer.`); }
console.log(sortie.join("\n"));
process.exit(nbE ? 1 : 0);

// profil.mjs : résume un Excel ou un CSV en 40 lignes au plus.
// Usage : node profil.mjs "<fichier.xlsx ou .csv>" [--feuille Nom]
import fs from "node:fs";
import path from "node:path";
import { lireXlsx, lireCsvTexte, nombreDe, dateTexte, serialEnIso, fmt, colNom } from "./commun.mjs";

const MAX = 40;
const args = process.argv.slice(2), iF = args.indexOf("--feuille");
const feuilleVoulue = iF >= 0 ? args.splice(iF, 2)[1] : null;
const fichier = args[0];
if (!fichier) { console.log('Usage : node profil.mjs "<fichier.xlsx ou .csv>" [--feuille Nom]'); process.exit(2); }
if (!fs.existsSync(fichier)) { console.log(`Fichier introuvable : ${fichier}`); process.exit(2); }

/* ---- lecture ---- */
let feuilles, notes = [];
try {
  if (/\.csv$|\.txt$|\.tsv$/i.test(fichier)) {
    const { sep, rangees } = lireCsvTexte(fs.readFileSync(fichier, "utf8"));
    feuilles = [{ nom: path.basename(fichier), rangees: rangees.map(r => r.map(v => v.trim() === "" ? null : { k: "s", v })), fusions: 0, formulesSansValeur: 0 }];
    notes.push(`séparateur « ${sep === "\t" ? "tabulation" : sep} »`);
  } else feuilles = lireXlsx(fichier).feuilles;
} catch (e) { console.log(`Lecture impossible : ${e.message}`); process.exit(2); }

/* ---- types ---- */
function classer(c) {
  if (!c) return null;
  if (c.k !== "s") return c;
  const d = dateTexte(c.v); if (d) return { k: "d", v: Date.parse(d) / 86400000 + 25569, txt: true };
  const n = nombreDe(c.v); if (n !== null) return { k: /%\s*$/.test(c.v) ? "p" : "n", v: n };
  return c;
}
const ETIQ = { n: "nombre", d: "date", p: "pourcentage", s: "texte", b: "oui/non", e: "erreur", mixte: "mixte" };
const MOYENNE = /taux|%|prix|d[ée]lai|moyen|note|score|ratio|[âa]ge|dur[ée]e|temp[ée]rature|co[uû]t unitaire|unitaire/i;
const estId = nom => nom.length <= 22 && /^(id|n[°o]|num|code|r[ée]f)\b|\b(id|code)$/i.test(nom.trim());
const estAnnee = c => /^(ann[ée]e|an|year)$/i.test(c.nom.trim()) || (c.k === "n" && c.min >= 1900 && c.max <= 2100 && Number.isInteger(c.min) && Number.isInteger(c.max));
const TOTAL = /^\s*(sous[- ]?)?(total|totaux|grand total|somme|ensemble)\b/i;

function analyser(f) {
  const R = f.rangees, nbL = R.length;
  let h = -1;
  for (let i = 0; i < Math.min(12, nbL); i++) {
    const v = (R[i] || []).map(classer).filter(Boolean);
    if (v.length >= 2 && v.filter(c => c.k === "s").length >= v.length * 0.7 && R.slice(i + 1, i + 4).some(r => r && r.some(Boolean))) { h = i; break; }
  }
  if (h < 0) h = R.findIndex(r => r && r.some(Boolean));
  const largeur = Math.max(0, ...R.slice(h).map(r => (r || []).length));
  const noms = []; for (let j = 0; j < largeur; j++) { const c = R[h]?.[j]; noms.push(c ? String(c.v).replace(/\s+/g, " ").trim() : `(colonne ${colNom(j)})`); }
  const data = [], totaux = [];
  for (let i = h + 1; i < nbL; i++) {
    const r = R[i] || []; if (!r.some(Boolean)) continue;
    const cl = r.map(classer);
    const lib = cl.slice(0, 3).find(c => c && c.k === "s" && TOTAL.test(String(c.v)));
    if (lib) totaux.push({ ligne: i + 1, lib: String(lib.v).trim(), cl }); else data.push({ ligne: i + 1, cl });
  }
  const cols = noms.map((nom, j) => {
    const vals = data.map(d => d.cl[j]).filter(Boolean), n = vals.length, cnt = {};
    for (const c of vals) cnt[c.k] = (cnt[c.k] || 0) + 1;
    const [kmax, nmax] = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0] || ["s", 0];
    const k = n === 0 ? "vide" : nmax >= n * 0.8 ? kmax : "mixte";
    const col = { nom, j, k, n, vides: data.length - n, cnt };
    const nums = vals.filter(c => c.k === k && typeof c.v === "number").map(c => c.v);
    if (nums.length && (k === "n" || k === "d" || k === "p")) {
      col.min = Math.min(...nums); col.max = Math.max(...nums); col.somme = nums.reduce((a, b) => a + b, 0); col.moy = col.somme / nums.length;
    }
    if (k === "s" || k === "mixte") {
      const fr = new Map(); for (const c of vals) if (c.k === "s") fr.set(String(c.v).trim(), (fr.get(String(c.v).trim()) || 0) + 1);
      col.distincts = fr.size; col.top = [...fr.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    }
    return col;
  });
  // doublons : rangées identiques ; valeurs répétées dans une colonne qui ressemble à un identifiant
  const vus = new Map(); let dbl = 0;
  for (const d of data) { const cle = JSON.stringify(d.cl.map(c => c ? c.v : null)); if (vus.has(cle)) dbl++; else vus.set(cle, 1); }
  let idRep = null;
  for (const c of cols) if (estId(c.nom) && c.n > 1) {
    const s = new Map(); for (const d of data) { const x = d.cl[c.j]; if (x) s.set(x.v, (s.get(x.v) || 0) + 1); }
    const rep = [...s.values()].filter(x => x > 1).length; if (rep) { idRep = `${c.nom}: ${rep} valeur(s) répétée(s)`; break; }
  }
  return { f, h, nbData: data.length, cols, totaux, data, dbl, idRep, largeur };
}

/* ---- affichage ---- */
const heure = v => { const m = Math.round(v * 1440); return String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
const valeur = (c, v) => c.k === "d" ? (c.max < 1 ? heure(v) : serialEnIso(v)) : estAnnee(c) ? String(v) : c.k === "p" ? fmt(v * 100, 1) + " %" : fmt(v);
function ligneCol(c, detail) {
  const p = [`${c.nom.slice(0, 28)} · ${c.k === "d" && c.max < 1 ? "heure" : ETIQ[c.k] || c.k}`];
  if (c.vides) p.push(`vides ${c.vides}`);
  if (c.min !== undefined) {
    if (c.k === "d") p.push(`${valeur(c, c.min)} → ${valeur(c, c.max)}`);
    else p.push(`min ${valeur(c, c.min)} · max ${valeur(c, c.max)}`, estId(c.nom) || estAnnee(c) ? "" : c.k === "p" || MOYENNE.test(c.nom) ? `moyenne ${valeur(c, c.moy)}` : `somme ${valeur(c, c.somme)}`);
  }
  if (c.top) { p.push(`${c.distincts} valeurs distinctes`); p.push(c.top.slice(0, detail ? 5 : 3).map(([v, n]) => `${String(v).slice(0, 22)} (${n})`).join(", ")); }
  if (c.k === "mixte") p.push("types : " + Object.entries(c.cnt).map(([k, n]) => `${ETIQ[k]} ${n}`).join(", "));
  return "  " + p.join(" · ");
}
function lignesTotaux(a) {
  const out = [], nums = a.cols.filter(c => c.k === "n" && !estId(c.nom) && !estAnnee(c)).slice(0, 3);
  const val = (d, c) => { const x = d.cl[c.j]; return x && typeof x.v === "number" ? x.v : null; }, pareil = (x, y) => Math.abs(x - y) <= Math.max(0.01, Math.abs(y) * 1e-6);
  // rangée calculée (marge = revenus - coûts, ou somme des deux d'avant) : elle ne s'additionne pas une deuxième fois
  const derivee = i => i >= 2 && nums.length > 0 && [-1, 1].some(s => nums.every(c => { const [x, y, z] = [a.data[i - 2], a.data[i - 1], a.data[i]].map(d => val(d, c)); return x !== null && y !== null && z !== null && z !== 0 && pareil(x + s * y, z); }));
  const der = new Set(a.data.map((d, i) => derivee(i) ? d.ligne : null).filter(Boolean));
  for (const t of a.totaux.slice(0, 3)) {
    const essai = saute => {
      const au = a.data.filter(d => d.ligne < t.ligne && !(saute && der.has(d.ligne))), trouve = new Map();
      for (const c of nums) { const x = val(t, c); if (x === null) continue; let s = 0; for (let q = 1; q <= au.length; q++) { s += val(au[au.length - q], c) || 0; if (q > 1 && pareil(s, x)) { trouve.set(q, (trouve.get(q) || 0) + 1); break; } } }
      const q = [...trouve.entries()].sort((x, y) => y[1] - x[1])[0]?.[0]; return q ? { q, au } : null;
    };
    const e = essai(false) || essai(true);
    const parts = nums.filter(c => val(t, c) !== null).map(c => {
      const x = val(t, c); if (!e) return `${c.nom.slice(0, 18)} ${fmt(x)}`;
      const s = e.au.slice(-e.q).reduce((p, d) => p + (val(d, c) || 0), 0);
      return pareil(s, x) ? `${c.nom.slice(0, 18)} ${fmt(x)} ✓` : `${c.nom.slice(0, 18)} ÉCART de ${fmt(x - s)} (déclaré ${fmt(x)}, somme ${fmt(s)})`;
    });
    out.push(`  Total rangée ${t.ligne} « ${t.lib.slice(0, 24)} » ${e ? `= somme de ${e.q} rangées` : "à réconcilier à la main"} : ${parts.join(" ; ") || "sans chiffre"}`);
  }
  if (a.totaux.length > 3) out.push(`  … ${a.totaux.length - 3} autre(s) rangée(s) de total`);
  return out;
}
function bloc(a, budget, detail) {
  const f = a.f, out = [];
  const flags = [];
  if (f.fusions) flags.push(`${f.fusions} fusions`);
  if (f.formulesSansValeur) flags.push(`${f.formulesSansValeur} formules sans valeur en cache`);
  if (a.dbl) flags.push(`${a.dbl} rangée(s) en double`);
  if (a.idRep) flags.push(a.idRep);
  out.push(`■ ${f.nom.slice(0, 40)} : ${a.nbData} rangées × ${a.largeur} colonnes${a.h > 0 ? ` (en-têtes ligne ${a.h + 1})` : ""}${flags.length ? " · " + flags.join(" · ") : ""}`);
  if (a.nbData === 0) { out[0] += " · feuille vide"; return out; }
  const tot = lignesTotaux(a).slice(0, Math.max(1, Math.min(4, Math.floor(budget / 3))));
  const place = budget - 1 - tot.length;
  if (place < 1) { out.push("  colonnes : " + a.cols.map(c => c.nom).join(", ")); return out.slice(0, budget); }
  let cols = a.cols;
  if (cols.length > place) {
    const poids = c => c.k === "n" && !estId(c.nom) && !estAnnee(c) ? 0 : c.k === "p" || c.k === "d" ? 1 : c.k === "s" && c.distincts <= 12 ? 2 : 3;
    const garde = new Set([...cols].sort((x, y) => poids(x) - poids(y) || x.j - y.j).slice(0, place - 1));
    cols = cols.filter(c => garde.has(c));
  }
  const cl = cols.map(c => ligneCol(c, detail));
  if (cols.length < a.cols.length) cl.push(`  … ${a.cols.length - cols.length} colonnes de plus (relancer avec --feuille "${f.nom}")`);
  return [...out, ...cl, ...tot].map(l => l.length > 230 ? l.slice(0, 227) + "…" : l);
}

const analyses = feuilles.map(analyser);
let sortie = [`${path.basename(fichier)} · ${feuilles.length} feuille(s)${notes.length ? " · " + notes.join(" · ") : ""}`];
if (feuilleVoulue) {
  const a = analyses.find(x => x.f.nom.trim().toLowerCase() === feuilleVoulue.trim().toLowerCase());
  if (!a) sortie.push(`Feuille « ${feuilleVoulue} » introuvable. Feuilles : ${feuilles.map(f => f.nom).join(", ")}`);
  else {
    sortie.push(...bloc(a, MAX - 1 - 4, true));
    const ex = a.data.slice(0, 3).map(d => "  rangée " + d.ligne + " : " + d.cl.map(c => c ? (c.k === "d" ? serialEnIso(c.v) : String(c.v).slice(0, 14)) : "·").slice(0, 8).join(" | "));
    sortie.push(...ex);
  }
} else {
  const reste = MAX - 1;
  let utilise = 0;
  analyses.forEach((a, i) => { const dispo = Math.max(2, Math.floor((reste - utilise) / (analyses.length - i))); if (dispo < 1) return; const b = bloc(a, dispo, false); sortie.push(...b); utilise += b.length; });
  if (utilise >= reste && analyses.length > 1) sortie.push("");
}
sortie = sortie.filter((l, i, t) => !(l === "" && i === t.length - 1));
if (sortie.length > MAX) sortie = [...sortie.slice(0, MAX - 1), `… ${sortie.length - MAX + 1} lignes de plus (--feuille "Nom")`];
console.log(sortie.join("\n"));

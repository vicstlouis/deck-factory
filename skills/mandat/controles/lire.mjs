/* node lire.mjs "<dossier ou fichier>"   dit comment lire chaque document et sort le texte des Word et PowerPoint dans un dossier temporaire.
   N'écrit jamais dans le dossier du client. Aucune dépendance. */
import { readFileSync as lire, writeFileSync as ecrire, existsSync as existe, statSync, readdirSync, mkdtempSync } from "node:fs";
import { join, extname, basename, relative, resolve } from "node:path";
import { tmpdir } from "node:os";
import { lireZip, deXml } from "./commun.mjs";

const src = resolve(process.argv[2] || "."); if (!existe(src)) { console.error("Introuvable : " + src); process.exit(1); }
const base = statSync(src).isDirectory() ? src : null, F = [];
(function va(p, n) { if (!statSync(p).isDirectory()) F.push(p); else if (n < 7) for (const x of readdirSync(p)) if (!/^(~\$|\.|node_modules$)/.test(x)) va(join(p, x), n + 1); })(src, 0);

/* texte d'un paragraphe Word (w) ou PowerPoint (a), tableaux rendus en « a | b | c » */
const mots = (p, ns) => { let s = ""; for (const m of p.matchAll(new RegExp(`<${ns}:t(?: [^>]*)?>([^<]*)</${ns}:t>|<${ns}:(?:tab|br)\\b[^>]*>`, "g"))) s += m[1] ?? " "; return deXml(s).replace(/\s+/g, " ").trim(); };
const paras = (x, ns) => {
  const R = []; let reste = x; const t = new RegExp(`<${ns}:tr\\b[\\s\\S]*?</${ns}:tr>`, "g"), p = new RegExp(`</${ns}:p>`), c = new RegExp(`<${ns}:tc\\b[\\s\\S]*?</${ns}:tc>`, "g");
  let i = 0; for (const m of reste.matchAll(t)) { R.push(...reste.slice(i, m.index).split(p).map(q => mots(q, ns))); R.push([...m[0].matchAll(c)].map(q => mots(q[0], ns)).join(" | ")); i = m.index + m[0].length; }
  R.push(...reste.slice(i).split(p).map(q => mots(q, ns))); return R.filter(l => l.replace(/[ |]/g, "")); };
const num = s => +s.match(/(\d+)\.xml$/)[1];
function texte(f) {
  const z = lireZip(lire(f)); if (/\.docx$/i.test(f)) return paras(z.texte("word/document.xml") || "", "w").join("\n");
  return z.noms.filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => num(a) - num(b)).map((n, i) => {
    const rel = z.texte(`ppt/slides/_rels/${basename(n)}.rels`)?.match(/notesSlides\/(notesSlide\d+\.xml)/)?.[1], notes = rel ? paras(z.texte("ppt/notesSlides/" + rel) || "", "a").filter(l => !/^\d+$/.test(l)) : [];
    return `## Diapo ${i + 1}\n${paras(z.texte(n), "a").join("\n")}${notes.length ? `\nNotes : ${notes.join(" ")}` : ""}`; }).join("\n\n");
}

let dos = null; const L = [];
for (const f of F) {
  const e = extname(f).toLowerCase(), nom = base ? relative(base, f) : basename(f), ko = Math.max(1, Math.round(statSync(f).size / 1024)); if (/( - Deck Factory\.html| - Mon deck\.json)$/i.test(f)) continue;
  if (/^\.(docx|pptx)$/.test(e)) {
    try { const t = texte(f); dos ||= mkdtempSync(join(tmpdir(), "lecture-")); const s = join(dos, nom.replace(/[\\/]/g, "__") + ".txt"); ecrire(s, t); L.push(`${nom} · ${t.length} caractères · Read « ${s} »`); }
    catch (x) { L.push(`${nom} · illisible (${x.message})`); }
  } else if (/^\.(xlsx|xlsm|csv|tsv)$/.test(e)) L.push(`${nom} · ${ko} Ko · profil.mjs, jamais le fichier en entier`);
  else if (/^\.(txt|md|json|html?)$/.test(e)) L.push(`${nom} · ${ko} Ko · Read${ko > 60 ? ", par morceaux" : ""}`);
  else if (/^\.(pdf|png|jpe?g|webp|gif)$/.test(e)) L.push(`${nom} · ${ko} Ko · Read`);
  else L.push(`${nom} · ${ko} Ko · format non lu, demander une autre version si c'est important`);
}
console.log(`${L.length} document(s)\n${L.slice(0, 60).join("\n")}${L.length > 60 ? `\n… et ${L.length - 60} de plus` : ""}`);

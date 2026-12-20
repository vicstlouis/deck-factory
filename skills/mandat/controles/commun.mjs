// Outils communs aux contrôles : zip, Excel, CSV, nombres. Aucune dépendance.
import fs from "node:fs";
import zlib from "node:zlib";

/* ---------- Zip (lecture seule) ---------- */
export function lireZip(buf) {
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error("ce fichier n'est pas un .xlsx valide (zip illisible)");
  const n = buf.readUInt16LE(fin + 10); let p = buf.readUInt32LE(fin + 16); const fich = {};
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const meth = buf.readUInt16LE(p + 10), comp = buf.readUInt32LE(p + 20), ln = buf.readUInt16LE(p + 28), le = buf.readUInt16LE(p + 30), lc = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const nom = buf.toString("utf8", p + 46, p + 46 + ln);
    fich[nom] = { meth, comp, off }; p += 46 + ln + le + lc;
  }
  return {
    noms: Object.keys(fich),
    texte(nom) {
      const f = fich[nom]; if (!f) return null;
      const o = f.off, d = o + 30 + buf.readUInt16LE(o + 26) + buf.readUInt16LE(o + 28), brut = buf.subarray(d, d + f.comp);
      return (f.meth === 0 ? brut : zlib.inflateRawSync(brut)).toString("utf8");
    },
  };
}

/* ---------- XML minimal ---------- */
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export const deXml = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] ?? m)).replace(/_x([0-9a-f]{4})_/gi, (m, h) => String.fromCharCode(parseInt(h, 16)));
const attr = (s, nom) => { const m = s.match(new RegExp(`\\b${nom}="([^"]*)"`)); return m ? deXml(m[1]) : null; };
const textes = s => [...s.matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map(m => deXml(m[1] || "")).join("");
const colNum = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
export const colNom = i => { let s = ""; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };

const FMT_DATE = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
function genreFormat(code) {
  const c = code.replace(/"[^"]*"/g, "").replace(/\\./g, "").replace(/\[[^\]]*\]/g, "").replace(/_.|\*./g, "");
  if (/%/.test(c)) return "p";
  if (/[dmyhs]/i.test(c) && !/^(general|standard)$/i.test(c.trim())) return "d";
  return "n";
}

/* ---------- Excel ---------- */
// Renvoie { feuilles: [{ nom, rangees: [[cellule]], fusions, formulesSansValeur }] }
// cellule = null | { k: "n"|"d"|"p"|"s"|"b"|"e", v }
export function lireXlsx(chemin) {
  const z = lireZip(fs.readFileSync(chemin));
  const wb = z.texte("xl/workbook.xml"); if (!wb) throw new Error("classeur illisible (xl/workbook.xml absent)");
  const rels = z.texte("xl/_rels/workbook.xml.rels") || "";
  const cibles = {}; for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) cibles[attr(m[0], "Id")] = attr(m[0], "Target");
  const ss = z.texte("xl/sharedStrings.xml") ? [...z.texte("xl/sharedStrings.xml").matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => textes((m[1] || "").replace(/<rPh\b[\s\S]*?<\/rPh>/g, ""))) : [];
  const st = z.texte("xl/styles.xml") || "", perso = {};
  for (const m of st.matchAll(/<numFmt\b[^>]*>/g)) perso[attr(m[0], "numFmtId")] = attr(m[0], "formatCode") || "";
  const blocXf = (st.match(/<cellXfs\b[\s\S]*?<\/cellXfs>/) || [""])[0];
  const genres = [...blocXf.matchAll(/<xf\b[^>]*>/g)].map(m => { const id = +attr(m[0], "numFmtId"); return id === 9 || id === 10 ? "p" : FMT_DATE.has(id) ? "d" : perso[id] ? genreFormat(perso[id]) : "n"; });
  const feuilles = [];
  for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
    const nom = attr(m[0], "name"), rid = attr(m[0], "r:id"); let cible = cibles[rid]; if (!cible) continue;
    cible = cible.startsWith("/") ? cible.slice(1) : "xl/" + cible;
    const xml = z.texte(cible); if (xml == null) continue;
    const rangees = []; let sansValeur = 0;
    for (const c of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = c[1], ref = attr(a, "r"); if (!ref || c[2] === undefined) continue;
      const mm = ref.match(/^([A-Z]+)(\d+)$/); if (!mm) continue;
      const ci = colNum(mm[1]), ri = +mm[2] - 1, t = attr(a, "t"), s = attr(a, "s"), corps = c[2];
      const vm = corps.match(/<v>([\s\S]*?)<\/v>/); let cel = null;
      if (t === "inlineStr") { const x = textes(corps); if (x !== "") cel = { k: "s", v: x }; }
      else if (!vm) { if (/<f\b/.test(corps)) sansValeur++; }
      else {
        const v = deXml(vm[1]);
        if (t === "s") { const x = ss[+v] ?? ""; if (x !== "") cel = { k: "s", v: x }; }
        else if (t === "str") { if (v !== "") cel = { k: "s", v }; }
        else if (t === "b") cel = { k: "b", v: v === "1" };
        else if (t === "e") cel = { k: "e", v };
        else if (v !== "" && isFinite(+v)) cel = { k: genres[+s] || "n", v: +v };
      }
      (rangees[ri] ||= [])[ci] = cel;
    }
    // Cellules fusionnées : on remplit vers le bas pour qu'une fusion verticale ne compte pas comme vide
    const fus = [...xml.matchAll(/<mergeCell\b[^>]*>/g)].map(x => attr(x[0], "ref")).filter(Boolean);
    for (const f of fus) {
      const q = f.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/); if (!q) continue;
      const c0 = colNum(q[1]), r0 = +q[2] - 1, c1 = colNum(q[3]), r1 = +q[4] - 1, src = rangees[r0]?.[c0];
      if (src && r1 > r0 && c1 === c0) for (let r = r0 + 1; r <= r1; r++) (rangees[r] ||= [])[c0] = src;
    }
    for (let i = 0; i < rangees.length; i++) rangees[i] ||= [];
    feuilles.push({ nom, rangees, fusions: fus.length, formulesSansValeur: sansValeur });
  }
  return { feuilles };
}

/* ---------- CSV ---------- */
export function lireCsvTexte(txt, sep) {
  txt = txt.replace(/^\uFEFF/, "");
  if (!sep) { const l1 = txt.split(/\r?\n/)[0] || ""; const c = d => l1.split(d).length - 1; sep = [";", "\t", ",", "|"].sort((a, b) => c(b) - c(a))[0]; if (!c(sep)) sep = ";"; }
  const rangees = []; let r = [], f = "", q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { r.push(f); f = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && txt[i + 1] === "\n") i++; r.push(f); f = ""; rangees.push(r); r = []; }
    else f += ch;
  }
  if (f !== "" || r.length) { r.push(f); rangees.push(r); }
  return { sep, rangees };
}

/* ---------- Nombres et dates en texte ---------- */
const ESP = /[\s\u00a0\u202f\u2009]/g;
// Lit « 1 234,5 », « 1.234,5 », « 1,234.5 », « 12 % », « 1,9 M$ ». Renvoie null si ce n'est pas un nombre.
export function nombreDe(s, { decVirgule = true } = {}) {
  if (typeof s === "number") return s;
  let t = String(s).trim().replace(/[−–]/g, "-"); if (!t) return null;
  t = t.replace(/\s*(\$|€|k\$|m\$|M\$|G\$|\bCAD\b|\$ CA)$/i, "").replace(/^[$€]\s*/, "");
  if (!/^[-+]?[\d\s\u00a0\u202f.,]+%?$/.test(t)) return null;
  const pct = t.endsWith("%"); if (pct) t = t.slice(0, -1);
  t = t.replace(ESP, "");
  if (!/\d/.test(t)) return null;
  const vir = t.lastIndexOf(","), pt = t.lastIndexOf(".");
  if (vir >= 0 && pt >= 0) { if (vir > pt) t = t.replace(/\./g, "").replace(",", "."); else t = t.replace(/,/g, ""); }
  else if (vir >= 0) { if ((t.match(/,/g) || []).length > 1) t = t.replace(/,/g, ""); else if (!decVirgule && /^[-+]?\d{1,3},\d{3}$/.test(t)) t = t.replace(",", ""); else t = t.replace(",", "."); }
  else if (pt >= 0 && (t.match(/\./g) || []).length > 1) t = t.replace(/\./g, "");
  const n = Number(t); return isFinite(n) ? (pct ? n / 100 : n) : null;
}
export const serialEnIso = n => new Date(Date.UTC(1899, 11, 30) + Math.round(n * 86400000)).toISOString().slice(0, 10);
export function dateTexte(s) {
  s = String(s).trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return +m[2] > 12 ? `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}
export const fmt = (n, d = 2) => (Math.abs(n) >= 1e15 ? String(n) : n.toLocaleString("fr-CA", { maximumFractionDigits: d })).replace(/\u202f|\u00a0/g, " ");
export const normaliser = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

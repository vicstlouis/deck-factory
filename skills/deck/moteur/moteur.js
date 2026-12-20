/* Moteur de decks : lit un fichier de contenu, dessine chaque page dans un cadre de 1280 x 720 (13,33 x 7,5 pouces).
   Formes : r rectangle ou forme (texte possible dedans), t texte, l ligne, c graphique, tab tableau, i icône, g courbes, a anneau, logo, img.
   Texte : **gras**, __italique__, [[accent]]. Tailles en points, position en pixels (96 par pouce). */
"use strict";
const M = 58, BLANC = "#ffffff", NB = "\u00a0";
const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, f) => { const x = hx(a), y = hx(b); return "#" + x.map((v, i) => Math.round(v * (1 - f) + y[i] * f).toString(16).padStart(2, "0")).join(""); };
const pale = (c, f) => mix(c, BLANC, f);
const R = (x, y, w, h, fill, o = {}) => ({ k: "r", x, y, w, h, fill, ...o });
const T = (x, y, w, h, t, o = {}) => ({ k: "t", x, y, w, h, t, ...o });
const L = (x1, y1, x2, y2, c, w = 1) => ({ k: "l", x1, y1, x2, y2, c, w });
const I = (x, y, s, n, c) => ({ k: "i", x, y, s, n, c });
const G = (x, y, w, h, c, op) => ({ k: "g", x, y, w, h, c, op });
const A = (cx, cy, ro, ri, a0, a1, fill) => ({ k: "a", cx, cy, ro, ri, a0, a1, fill });
const LOGO = (x, y, w, h, fond, al) => ({ k: "logo", x, y, w, h, fond, al });
/* ---------------------------------------------------------------- texte et nombres */
const MOIS = "janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre";
const typo = s => String(s ?? "").trim().replace(/(\p{L})'/gu, "$1’").replace(/(\d) (?=\d{3}(?!\d))/g, "$1" + NB)
  .replace(/(\d) (?=(?:%|\$|k\$|M\$|G\$|h\b|km\b|kg\b|t\b|jours?\b|mois\b|semaines?\b|ans?\b|pts?\b|points?\b))/g, "$1" + NB)
  .replace(new RegExp(`(\\d|1er) (?=(?:${MOIS})(?!\\p{L}))`, "gu"), "$1" + NB).replace(/ (?=[?!:;»])/g, NB).replace(/« /g, "«" + NB).replace(/ → /g, NB + "→ ");
const sansAccent = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const num = s => { if (typeof s === "number") return s; const m = String(s ?? "").replace(/[\u00a0\u202f ]/g, "").replace(/[−–]/g, "-").match(/-?\d+(?:[.,]\d+)?/); return m ? +m[0].replace(",", ".") : NaN; };
const unite = s => String(s ?? "").replace(/^[^\d]*[−–-]?[\d\u00a0\u202f .,]*/, "").trim();
const decs = l => Math.min(2, Math.max(0, ...l.map(v => { const s = String(+(+v).toFixed(2)); return s.includes(".") ? s.split(".")[1].length : 0; })));
const nbf = (v, d = 0, u = "") => (v < 0 ? "−" : "") + Math.abs(v).toFixed(d).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, NB) + (u ? NB + u : "");
const mots = s => String(s || "").split(/\s+/).filter(Boolean).length;
const nu = s => String(s ?? "").replace(/\*\*|__|\[\[|\]\]/g, "");
/* ---------------------------------------------------------------- lecture du contenu */
const TYPES = { couverture: [0, 9], sommaire: [2, 5], intercalaire: [0, 9], chiffre: [0, 6], graphique: [0, 99], comparer: [0, 7], avantapres: [1, 6], cartes: [2, 6], etapes: [2, 6], calendrier: [1, 9], tableau: [1, 12], causes: [1, 4], decisions: [1, 4], matrice: [2, 10], citation: [1, 3], image: [0, 5], fin: [0, 4], blanche: [0, 0] };
const cellules = s => s.split("|").map(typo);
const fort = l => { const f = /^\*(?!\*)/.test(l[0] || ""); if (f) l[0] = l[0].slice(1).trim(); l.fort = f; return l; };
function lire(txt) {
  const D = { meta: {}, pages: [], sections: [], alertes: [] }; let p = null, g = null;
  txt.replace(/^\ufeff/, "").split(/\r?\n/).forEach((brut, n) => {
    const l = brut.trim(); if (!l) return; const reste = l.slice(2).trim(), c = l.slice(0, 2);
    if (p && !l.startsWith("## ") && !l.startsWith("# ")) p.lf = n;
    if (l.startsWith("//")) { if (p) p.notes.push(typo(l.slice(2))); return; }
    if (l.startsWith("## ")) { D.sections.push(typo(l.slice(3))); p = g = null; return; }
    if (c === "# ") { const [t, a, b] = cellules(reste), type = sansAccent(t).replace(/[^a-z]/g, "");
      p = { type, titre: a || "", court: b || "", sec: D.sections.length, lignes: [], tetes: [], grands: [], graphs: [], notes: [], o: {}, ld: n, lf: n }; g = null;
      if (!TYPES[type]) { D.alertes.push(`ligne ${n + 1} : type « ${t} » inconnu`); p.type = "cartes"; } D.pages.push(p); return; }
    if (p && c === "~ ") { const [t, a, b] = cellules(reste); g = { type: sansAccent(t), titre: a || "", sous: b || "", tetes: [], lignes: [], o: {} }; p.graphs.push(g); return; }
    if (p && c === ": ") { const q = g || p; q.tetes = cellules(reste).map((t, i) => /^\*(?!\*)/.test(t) ? (q.choix = i, t.slice(1).trim()) : t); return; }
    if (p && c === "- ") { (g || p).lignes.push(fort(cellules(reste))); return; }
    if (p && c === "= ") { p.grands.push(fort(cellules(reste))); return; }
    if (p && c === "> ") { p.message = typo(reste); return; }
    if (c === "@ ") return;
    const m = l.match(/^([\p{L}][\p{L} ]{1,18}?)\s*:\s*(.+)$/u);
    if (m) { const k = sansAccent(m[1]); if (p && k === "cadre") { (p.cadres ||= []).push(typo(m[2])); return; } (p ? (g || p).o : D.meta)[k] = p ? typo(m[2]) : m[2].trim(); return; }
    D.alertes.push(`ligne ${n + 1} : pas comprise « ${l.slice(0, 50)} »`); });
  const m = D.meta; ["titre", "sous", "source", "client"].forEach(k => m[k] && (m[k] = typo(m[k])));
  const vide = (type, titre, sec) => ({ type, titre, court: "", sec, lignes: [], tetes: [], grands: [], graphs: [], notes: [], o: {}, auto: 1 });
  const inter = m.intercalaires ? !/^non/i.test(m.intercalaires) : D.pages.length >= 10;
  if (inter && D.sections.length > 1) { const s = []; let der = 0; D.pages.forEach(p => { if (p.sec > der) { der = p.sec; s.push(vide("intercalaire", D.sections[der - 1], der)); } s.push(p); }); D.pages = s; }
  if (!D.pages.some(p => p.type === "couverture")) D.pages.unshift(vide("couverture", m.titre || "Sans titre", 0));
  return D; }
function verifier(D) { D.pages.forEach((p, i) => { p.n = i + 1; for (const q of [p, ...p.graphs]) if (q.o.accent) { const l = q.o.accent.split(",").map(s => sansAccent(s)); q.lignes.forEach(r => { if (l.includes(sansAccent(nu(r[0])))) r.fort = true; }); } const [a, b] = TYPES[p.type], k = p.lignes.length;
  if (p.type === "blanche" && k) D.alertes.push(`p${i + 1} : une page blanche n'a que des lignes cadre:`);
  else if (k < a || k > b) D.alertes.push(`p${i + 1} : ${p.type} avec ${k} lignes, prévu ${a} à ${b}`);
  if (p.titre.includes(":")) D.alertes.push(`p${i + 1} : deux-points dans le titre`);
  if (p.type === "graphique" && (!p.graphs.length || p.graphs.length > 3)) D.alertes.push(`p${i + 1} : ${p.graphs.length} graphique, prévu 1 à 3`);
  if (!p.auto && !["couverture", "fin", "citation", "image"].includes(p.type) && !p.titre) D.alertes.push(`p${i + 1} : sans titre`); }); return D; }
/* ---------------------------------------------------------------- Excel : @ fichier.xlsx!Feuille!A1:D9 */
async function plageExcel(buf, ref) {
  const [, feuille, zone] = ref.split("!"), z = await JSZip.loadAsync(buf), x = async n => new DOMParser().parseFromString(await z.file(n).async("string"), "text/xml"), tous = (d, t) => [...d.getElementsByTagNameNS("*", t)];
  const wb = await x("xl/workbook.xml"), rel = await x("xl/_rels/workbook.xml.rels"), sh = tous(wb, "sheet").find(s => s.getAttribute("name").trim() === feuille.trim()); if (!sh) throw Error(`feuille « ${feuille} » absente`);
  const id = sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id"), cible = tous(rel, "Relationship").find(r => r.getAttribute("Id") === id).getAttribute("Target").replace(/^\/?(xl\/)?/, "xl/");
  const ss = z.file("xl/sharedStrings.xml") ? tous(await x("xl/sharedStrings.xml"), "si").map(s => tous(s, "t").map(t => t.textContent).join("")) : [], d = await x(cible), col = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
  const m = zone.replace(/\$/g, "").toUpperCase().match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/); if (!m) throw Error(`plage « ${zone} » invalide`); const [c0, r0, c1, r1] = [col(m[1]), +m[2], col(m[3]), +m[4]], out = [];
  for (let r = r0; r <= r1; r++) out.push(Array(c1 - c0 + 1).fill(""));
  tous(d, "c").forEach(c => { const a = c.getAttribute("r").match(/([A-Z]+)(\d+)/), C = col(a[1]), r = +a[2]; if (C < c0 || C > c1 || r < r0 || r > r1) return; const t = c.getAttribute("t"), v = tous(c, t === "inlineStr" ? "t" : "v")[0]?.textContent ?? ""; out[r - r0][C - c0] = t === "s" ? ss[+v] : t === "str" || t === "inlineStr" ? v : v === "" ? "" : +v; });
  return out; }
/* Remplace chaque « @ fichier!feuille!plage » par ses lignes, pour un contenu complet sans le classeur */
async function developper(txt, fichiers, al = []) { const out = [], cache = {}; let graph = false;
  for (const l of txt.split(/\r?\n/)) { const s = l.trim(); if (s.startsWith("# ")) graph = false; if (s.startsWith("~ ")) graph = true; if (!s.startsWith("@ ")) { out.push(l); continue; }
    const m = s.slice(2).match(/^(.*?)(?:\s+x([\d.,]+))?$/), nom = m[1].split("!")[0].trim(), buf = fichiers[nom] || fichiers[nom.split(/[\\/]/).pop()]; if (!buf) { al.push(`fichier « ${nom} » introuvable`); continue; }
    try { const t = cache[m[1]] ||= await plageExcel(buf, m[1]), k = m[2] ? num(m[2]) : 1; out.push(": " + t[0].slice(graph ? 1 : 0).join(" | ")); const annee = t[0].map((_, j) => t.slice(1).every(r => r[j] === "" || Number.isInteger(r[j]) && r[j] > 1950 && r[j] < 2100)); t.slice(1).filter(r => r.some(v => v !== "")).forEach(r => out.push("- " + r.map((v, j) => typeof v === "number" ? annee[j] ? v : Math.abs(v * k) >= 1000 ? nbf(v * k) : String(+(v * k).toFixed(Math.abs(v * k) < 10 ? 2 : Math.abs(v * k) < 100 ? 1 : 0)).replace(".", ",") : v).join(" | "))); } catch (e) { al.push(`${m[1]}, ${e.message}`); } }
  return out.join("\n"); }
/* ---------------------------------------------------------------- mesure du texte */
const toile = document.createElement("canvas").getContext("2d"), larg = new Map();
const largeur = (m, f, b, i) => { const k = f + (b ? 1 : 0) + (i ? 1 : 0) + m; let v = larg.get(k); if (v === undefined) { toile.font = `${i ? "italic " : ""}${b ? 700 : 400} 100px ${f},Arial`; v = toile.measureText(m).width / 100; larg.set(k, v); } return v; };
function bouts(t) { const out = []; let b = 0, i = 0, a = 0; for (const s of String(t).split(/(\*\*|__|\[\[|\]\])/)) { if (s === "**") b ^= 1; else if (s === "__") i ^= 1; else if (s === "[[") a = 1; else if (s === "]]") a = 0; else if (s) out.push({ t: s, b, i, a }); } return out; }
function mesurer(e, sz) { const px = sz * 4 / 3, W = e.w / px * .96 - .04, esp = largeur(" ", e.f, e.b, e.it); let n = 0, max = 0, der = 0;
  for (const par of [].concat(e.t)) { const ms = []; let colle = false; for (const r of bouts(par)) r.t.split(" ").forEach((m, j) => { const w = m ? largeur(m, e.f, e.b || r.b, e.it || r.i) : 0; if (j || !colle) ms.push(w); else ms[ms.length - 1] += w; colle = true; });
    let x = 0; n++; for (const w of ms) { if (w > W) return null; if (x && x + esp + w > W) { max = Math.max(max, x); x = w; n++; } else x += (x ? esp : 0) + w; } max = Math.max(max, x); der = x; }
  return { n, seul: n > 1 && der < max * .22, w: max * px, h: n * px * e.lh + ([].concat(e.t).length - 1) * (e.pa || 0) }; }
/* Donne à chaque texte sa taille : la plus grande qui tient. Les textes d'un même groupe « g » gardent la même. */
function ajuster(els, S, al) { const gr = {};
  for (const e of els) { if (e.t === undefined || e.k === "c" || e.k === "tab") continue; e.f ||= S.fx; e.lh ||= 1.28; e.sz ||= 14; const bas = e.min || Math.max(9, e.sz * .55), bx = e.k === "r" ? { ...e, w: e.w - 2 * (e.mx ?? 14), h: e.h - Math.min(12, e.h * .16) } : e; let sz = e.sz, m;
    while (!((m = mesurer(bx, sz)) && m.h <= bx.h + 1) && sz > bas) sz -= .5;
    if (!m || m.h > bx.h + 3) { al.push(`texte trop long « ${nu([].concat(e.t)[0]).slice(0, 45)} »`); m ||= { n: 1, w: bx.w, h: bx.h }; }
    /* Un mot seul sur la dernière ligne : une taille un peu plus petite le remonte */
    if (!e.g && m.seul && [].concat(e.t).length === 1) for (let q = sz - .5; q >= Math.max(bas, sz * .86); q -= .5) { const k = mesurer(bx, q); if (k && k.n < m.n) { sz = q; break; } }
    e.sz = sz; if (e.g) gr[e.g] = Math.min(gr[e.g] ?? 99, sz); }
  for (const e of els) if (e.t !== undefined && e.sz && e.f && e.k !== "c" && e.k !== "tab") { if (e.g) e.sz = gr[e.g]; const bx = e.k === "r" ? { ...e, w: e.w - 2 * (e.mx ?? 14) } : e; e.m = mesurer(bx, e.sz) || { n: 1, w: bx.w, h: bx.h }; }
  return els; }
/* Rien ne touche un texte : ni une ligne, ni le bord d'une forme, ni un autre texte */
function controler(els) { const al = [], B = els.filter(e => e.m && nu([].concat(e.t).join("")).trim()).map(e => { const mx = e.k === "r" ? (e.mx ?? 14) : 0, w = e.w - 2 * mx, x = e.x + mx + (e.al === "c" ? (w - e.m.w) / 2 : e.al === "r" ? w - e.m.w : 0), y = e.y + (e.va === "m" ? (e.h - e.m.h) / 2 : e.va === "b" ? e.h - e.m.h : 0), j = e.sz * 4 / 3 * Math.max(0, e.lh - .95) / 2; return { e, x0: x, x1: x + e.m.w, y0: y + j, y1: y + e.m.h - j, s: nu([].concat(e.t)[0]).slice(0, 32) }; });
  const rang = new Map(els.map((e, i) => [e, i]));
  B.forEach((a, i) => { if (a.x0 < -1 || a.x1 > 1281 || a.y0 < -1 || a.y1 > 721) al.push(`hors page « ${a.s} »`);
    B.slice(i + 1).forEach(b => { if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 3 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 3) al.push(`« ${a.s} » touche « ${b.s} »`); });
    els.forEach(r => { if (r === a.e || r.deco) return; let q; if (r.k === "l") q = [Math.min(r.x1, r.x2), Math.min(r.y1, r.y2), Math.max(r.x1, r.x2), Math.max(r.y1, r.y2)]; else if (r.k === "r" || r.k === "logo" || r.k === "i") { const w = r.w || r.s, h = r.h || r.s; q = [r.x, r.y, r.x + w, r.y + h]; } else return;
      const ix = Math.min(a.x1, q[2]) - Math.max(a.x0, q[0]), iy = Math.min(a.y1, q[3]) - Math.max(a.y0, q[1]); if (r.k === "l" ? ix >= 0 && iy >= 0 : ix > 2 && iy > 2) { const dedans = r.k === "r" && a.x0 >= q[0] - 2 && a.x1 <= q[2] + 2 && a.y0 >= q[1] - 2 && a.y1 <= q[3] + 2 && rang.get(r) < rang.get(a.e); if (!dedans) al.push(`${r.k === "l" ? "ligne" : r.k === "r" ? "forme" : r.k === "i" ? "icône" : "logo"} sur « ${a.s} »`); } }); });
  return [...new Set(al)]; }
/* ---------------------------------------------------------------- icônes */
const IC={camion:'<path d="M2 6h12v10H2zM14 9h4l4 4v3h-8"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/>',boite:'<path d="M3 7.5L12 3l9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9"/>',argent:'<path d="M12 3v18M16.5 7.6c-1-1.4-2.7-2-4.5-2-2.5 0-4.5 1.2-4.5 3.2 0 4.3 9 2.2 9 6.4 0 2-2 3.2-4.5 3.2-2 0-3.7-.7-4.7-2.2"/>',coche:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',croix:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',cible:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',fiole:'<path d="M9 3h6M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7.5 15h9"/>',cle:'<path d="M14.8 5.2a4.6 4.6 0 0 0-5.9 5.9L3.6 16.4a2 2 0 0 0 0 2.8l1.2 1.2a2 2 0 0 0 2.8 0l5.3-5.3a4.6 4.6 0 0 0 5.9-5.9L16 12l-3-.9-.9-3z"/>',panier:'<path d="M3 4h2.5l2.2 11h10l2-8H6.2"/><circle cx="9" cy="19" r="1.5"/><circle cx="16.5" cy="19" r="1.5"/>',lieu:'<path d="M12 21s7-6.3 7-11.5a7 7 0 0 0-14 0C5 14.7 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',haut:'<path d="M12 20V5M5.5 11.5L12 5l6.5 6.5"/>',bas:'<path d="M12 4v15M5.5 12.5L12 19l6.5-6.5"/>',gens:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.6 14.2c2.6 0 4.4 1.9 4.4 4.8"/>',temps:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2.2"/>',ecran:'<path d="M3 4.5h18v12H3zM9 20.5h6M12 16.5v4"/>',alerte:'<path d="M12 3.5L22 20H2zM12 10v4.5"/><circle cx="12" cy="17.2" r=".6"/>',courbe:'<path d="M3 20h18M4 16l5-5 4 3 7-8M15.5 6H20v4.5"/>',idee:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.3 1 2.2h5.2c0-.9.4-1.7 1-2.2A6 6 0 0 0 12 3z"/>',usine:'<path d="M3 21V10l6 4v-4l6 4V4h5v17zM7 17.5h2M12 17.5h2"/>',papier:'<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',feuille:'<path d="M5 19C4 10 10 4 20 4c0 10-5 16-13 15M5 21c1-5 4-8 8-10"/>',bouclier:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9.5C7.5 20 4 17 4 12V6zM8.5 12l2.5 2.5 4.5-5"/>'};
const MOTS_IC = [[/camion|livrais|transport|flotte|route/, "camion"], [/stock|inventaire|produit|article|entrep|colis/, "boite"], [/client|equipe|employe|gens|talent|formation|benevol|membre|partenaire/, "gens"], [/temps|delai|calendrier|horaire|rapid|semaine/, "temps"], [/repar|entretien|remett|outil|mainten/, "cle"], [/test|pilote|essai|verif|diagnos/, "fiole"], [/command|achat|panier|vente|magasin/, "panier"], [/cout|prix|budget|gain|marge|revenu|frais|financ|argent|profit|invest/, "argent"], [/donnee|logiciel|numeri|ia\b|systeme|tableau de bord|automat/, "ecran"], [/risque|alerte|attention|limite|seuil/, "alerte"], [/croiss|augment|hausse|perform/, "courbe"], [/idee|innov|concept/, "idee"], [/site|region|ville|local|marche|quebec|montreal/, "lieu"], [/usine|product|fabric|machine/, "usine"], [/contrat|document|rapport|politique|regle/, "papier"], [/vert|durable|environn|carbone|energie/, "feuille"], [/protec|securit|qualit|conform/, "bouclier"], [/objectif|cible|priorit|plan|strateg/, "cible"]];
const icone = (l, i) => { const der = sansAccent(String(l[l.length - 1] || "")); if (l.length > 1 && IC[der]) return der; const s = sansAccent(nu(l[0]) + " " + nu(l[1] || "")), t = sansAccent(nu(l[0])); return (MOTS_IC.find(m => m[0].test(t)) || MOTS_IC.find(m => m[0].test(s)) || [0, ["cible", "coche", "idee", "courbe", "gens", "cle"][i % 6]])[1]; };
const sansIc = l => { const der = sansAccent(String(l[l.length - 1] || "")); return Object.assign(l.length > 1 && IC[der] ? l.slice(0, -1) : l.slice(), { fort: l.fort }); };
/* ---------------------------------------------------------------- graphiques */
const FORMES = { losange: (w, h) => [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]], chevron: (w, h) => { const d = Math.min(h * .32, w * .25); return [[0, 0], [w - d, 0], [w, h / 2], [w - d, h], [0, h], [d, h / 2]]; }, chevron1: (w, h) => { const d = Math.min(h * .32, w * .25); return [[0, 0], [w - d, 0], [w, h / 2], [w - d, h], [0, h]]; },
  fleche: (w, h) => { const d = Math.min(h * .8, w * .5); return [[0, h * .28], [w - d, h * .28], [w - d, 0], [w, h / 2], [w - d, h], [w - d, h * .72], [0, h * .72]]; }, bas: (w, h) => [[0, 0], [w, 0], [w / 2, h]], pointe: (w, h) => [[0, 0], [w, h / 2], [0, h]], ruban: (w, h) => [[0, 0], [w - h * .45, 0], [w, h / 2], [w - h * .45, h], [0, h]] };
/* Transforme les lignes du contenu en données de graphique, avec les couleurs du style */
function donnees(g, P, S) { const t = { colonnes: "col", barres: "bar", empile: "pile", ligne: "ligne", lignes: "ligne", courbe: "ligne", anneau: "anneau", cascade: "cascade" }[g.type] || "col", cats = g.lignes.map(l => nu(l[0])), n = Math.max(1, ...g.lignes.map(l => l.length - 1)), u = g.o.unite || "";
  const v = [...Array(n)].map((_, j) => g.lignes.map(l => num(l[j + 1]))), dec = g.o.decimales ? num(g.o.decimales) : decs(v.flat().filter(isFinite).map(x => +x.toFixed(Math.max(...v.flat().filter(isFinite).map(Math.abs)) < 100 ? 1 : 0))), fortes = g.lignes.map((l, i) => l.fort ? i : -1).filter(i => i >= 0), plat = v.flat().filter(isFinite), entiers = !g.o.decimales && !/%/.test(u) && plat.filter(Number.isInteger).length > plat.length * .6;
  const pal = n === 1 ? [P.accent] : n === 2 ? (t === "pile" ? [P.barres, P.accent] : [P.barres, P.accent]) : [P.fonce, P.accent, P.barres, mix(P.accent, BLANC, .5), P.muted].slice(0, n);
  const series = v.map((x, j) => ({ n: g.tetes[j] || (n > 1 ? `Série ${j + 1}` : ""), v: x, c: pal[j], cs: {} }));
  if (n === 1 && fortes.length) series[0].v.forEach((_, i) => { if (!fortes.includes(i)) series[0].cs[i] = P.barres; });
  if (t === "anneau") cats.forEach((_, i) => series[0].cs[i] = fortes.length ? (fortes.includes(i) ? P.accent : mix(P.barres, BLANC, i / cats.length * .6)) : [P.fonce, P.accent, P.barres, mix(P.accent, BLANC, .45), mix(P.fonce, BLANC, .45), P.muted][i % 6]);
  const N = cats.length, et = g.o.etiquettes, lab = et ? (/^non/.test(et) ? [] : /^tou/.test(et) ? null : et.split(",").map(s => cats.indexOf(s.trim())).filter(i => i >= 0)) : N > 12 ? [...new Set([0, ...fortes.slice(0, 1), N - 1])] : null;
  return { k: "c", type: t, cats, series, u, dec: entiers ? 0 : dec, entiers, lab, saut: Math.max(1, Math.ceil(N / 12)), min: 0, f: S.fx, P, leg: n > 1 && t !== "cascade", total: g.lignes.map(l => /^total|^net|^r[ée]sultat/i.test(nu(l[0])) || l.fort) }; }
/* Dans une série surtout entière, seule la valeur à virgule garde ses décimales */
const decV = (c, v) => c.entiers ? (Number.isInteger(v) ? 0 : decs([v])) : c.dec;
/* Taille des noms sous les colonnes : le mot le plus long tient toujours en entier */
const tailleCat = (c, n) => n > 12 ? 10.5 : Math.max(7, Math.min(12, c.sz || 13, (c.w / n - 12) / Math.max(...c.cats.flatMap(k => k.split(" ")).map(m => largeur(m, c.f, 0) * 4 / 3), .1)));
const hautLeg = c => c.h > 190 ? 44 : 32, largLeg = c => c.series.map(s => largeur(s.n, c.f, 0) * 16 + 44);
/* Coupe un nom sur plusieurs lignes, sans jamais séparer un mot */
function couper(k, f, sz, w) { const o = []; for (const m of k.split(" ")) { const l = o.length ? o[o.length - 1] + " " + m : m; if (o.length && largeur(l, f, 0) * sz * 4 / 3 <= w) o[o.length - 1] = l; else o.push(m); } return o; }
const nomsCat = (c, n) => c.cats.map(k => n > 12 ? [k] : couper(k, c.f, tailleCat(c, n), c.w / n * .84)), hautCat = (c, n) => n > 12 ? 24 : Math.max(28, 14 + Math.max(...nomsCat(c, n).map(l => l.length)) * tailleCat(c, n) * 4 / 3 * (c.f === "Poppins" ? 1.75 : 1.4));
function cascade(c) { let x = 0; const o = c.series[0].v.map((v, i) => { const t = i === 0 || c.total[i], a = t ? 0 : x, b = t ? v : x + v; x = b; return { bas: Math.min(a, b), h: Math.abs(b - a), t, v }; }); return o; }
function graphSvg(c) { const o = [], P = c.P, n = c.cats.length, sz = c.sz || 13, u = c.u, et = v => nbf(v, decV(c, v), u), voir = i => !c.lab || c.lab.includes(i), TT = (x, y, w, h, t, q) => ({ ...T(x, y, w, h, t, { f: c.f, lh: 1.15, ...q }), libre: 1 });
  let Y0 = c.y; if (c.leg) { const ws = largLeg(c), tot = ws.reduce((a, b) => a + b); let x = c.x + (c.w - tot) / 2; c.series.forEach((s, j) => { o.push(R(x, c.y + 6, 12, 12, s.c), TT(x + 18, c.y, ws[j], 24, s.n, { sz: 12, c: P.texte, va: "m" })); x += ws[j]; }); Y0 += hautLeg(c); }
  if (c.type === "anneau") { const tot = c.series[0].v.reduce((a, b) => a + b, 0), r = Math.min(c.h - 20, c.w * .5) / 2, cx = c.x + r + 8, cy = c.y + c.h / 2; let a = 0; c.series[0].v.forEach((v, i) => { const d = v / tot * 360; o.push(A(cx, cy, r, r * .62, a, a + d - .6, c.series[0].cs[i])); a += d; });
    const lh = Math.min(44, (c.h - 10) / n), x = cx + r + 34; c.cats.forEach((k, i) => { const y = cy - n * lh / 2 + i * lh; o.push(R(x, y + lh / 2 - 7, 14, 14, c.series[0].cs[i]), TT(x + 24, y, c.x + c.w - x - 24, lh, `**${et(c.series[0].v[i])}**  ${k}`, { sz: Math.min(14, sz + 1), c: P.texte, va: "m" })); }); return o; }
  const cas = c.type === "cascade" ? cascade(c) : null, all = cas ? cas.flatMap(q => [q.bas, q.bas + q.h]) : c.type === "pile" ? c.cats.map((_, i) => c.series.reduce((a, s) => a + (s.v[i] || 0), 0)) : c.series.flatMap(s => s.v).filter(isFinite), mx = Math.max(0, ...all) * 1.02, mn = Math.min(0, ...all) * 1.02;
  if (c.type === "bar") { const lg = Math.min(c.w * .42, Math.max(...c.cats.map(k => largeur(k, c.f, 0))) * sz * 4 / 3 + 14), x0 = c.x + lg, W = c.w - lg - 84, sl = (c.y + c.h - Y0) / n, pg = mn < 0 ? 58 : 0, X = v => x0 + pg + (v - mn) / (mx - mn) * (W - pg), bh = Math.min(sl * .68, 54) / c.series.length; c.cats.forEach((k, i) => { const y = Y0 + i * sl + (sl - bh * c.series.length) / 2; o.push(TT(c.x, Y0 + i * sl, lg - 12, sl, k, { sz, c: P.texte, va: "m", al: "r" })); c.series.forEach((s, j) => { const v = s.v[i]; if (!isFinite(v)) return; o.push(R(Math.min(X(0), X(v)), y + j * bh, Math.max(2, Math.abs(X(v) - X(0))), bh - (c.series.length > 1 ? 2 : 0), s.cs[i] || s.c)); if (voir(i)) o.push(TT(v < 0 ? X(v) - 116 : X(v) + 6, y + j * bh, 110, bh, et(v), { sz, b: j === c.series.length - 1, c: P.encre, va: "m", al: v < 0 ? "r" : "l" })); }); }); return o; }
  const hc = hautCat(c, n), top = Y0 + 26, bas = c.y + c.h - hc - (mn < 0 ? 22 : 0), Y = v => bas - (v - mn) / ((mx - mn) || 1) * (bas - top), sl = c.w / n, g = n > 12 ? .25 : c.series.length > 1 && c.type === "col" ? .3 : .42;
  if (c.type === "ligne") { const X = i => c.x + sl * (i + .5); c.series.forEach((s, j) => { o.push({ k: "pl", pts: s.v.map((v, i) => [X(i), Y(v)]).filter(q => isFinite(q[1])), c: s.c, w: 3 }); s.v.forEach((v, i) => { if (isFinite(v) && (c.lab ? c.lab.includes(i) : n <= 8 && c.series.length === 1 || i === n - 1 || !i)) o.push(R(X(i) - 4, Y(v) - 4, 8, 8, s.c, { r: 4 }), TT(X(i) - 50, Y(v) - 28, 100, 22, et(v), { sz, b: 1, c: P.encre, al: "c", va: "m" })); }); }); }
  else c.cats.forEach((k, i) => { const x0 = c.x + i * sl + sl * g / 2, w = sl * (1 - g); if (cas) { const q = cas[i]; o.push(R(x0, Y(q.bas + q.h), w, Math.max(2, Y(q.bas) - Y(q.bas + q.h)), q.t ? P.fonce : q.v < 0 ? P.accent : P.barres), TT(x0 - 40, Y(q.bas + q.h) - 24, w + 80, 22, et(q.v), { sz, b: 1, c: P.encre, al: "c", va: "m" })); return; }
    let cu = 0; c.series.forEach((s, j) => { const v = s.v[i]; if (!isFinite(v)) return; if (c.type === "pile") { const y = Y(cu + v), h = Y(cu) - y, f = s.cs[i] || s.c; o.push(R(x0, y, w, h, f)); if (voir(i) && h > 18) o.push(TT(x0, y, w, h, et(v), { sz, b: 1, c: lumi(f) > .4 ? P.encre : BLANC, al: "c", va: "m" })); cu += v; return; }
      const bw = w / c.series.length, x = x0 + j * bw, y = Math.min(Y(v), Y(0)), h = Math.max(1.5, Math.abs(Y(v) - Y(0))); o.push(R(x, y, bw, h, s.cs[i] || s.c)); if (voir(i)) { const dr = n > 12 && s.v[i + 1] > v, ye = Math.min(y, n > 12 && s.v[i - 1] > v ? Y(s.v[i - 1]) : y); o.push(TT(dr && i ? x - 80 : x - 40, v < 0 ? y + h + 2 : ye - 24, bw + 80, 22, et(v), { sz, b: j === c.series.length - 1, c: P.encre, al: dr && i ? "r" : "c", va: "m" })); } }); });
  c.cats.forEach((k, i) => { if (i % c.saut) return; const w = Math.max(sl - 6, c.saut > 1 ? sl * c.saut - 4 : 0); o.push(TT(c.x + i * sl + (sl - w) / 2, c.y + c.h - hc + 4, w, hc - 4, n > 12 ? k : couper(k, c.f, tailleCat(c, n), sl * .84).join("\n"), { sz: tailleCat(c, n), c: P.texte, al: "c" })); });
  o.push(L(c.x, Y(0), c.x + c.w, Y(0), P.ligne)); return o; }
/* ---------------------------------------------------------------- dessin à l'écran */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const anneauPts = e => { const pt = (a, r) => [e.cx + r * Math.sin(a * Math.PI / 180), e.cy - r * Math.cos(a * Math.PI / 180)], k = Math.max(6, Math.ceil((e.a1 - e.a0) / 4)), s = [...Array(k + 1)].map((_, i) => e.a0 + (e.a1 - e.a0) * i / k); return [...s.map(a => pt(a, e.ro)), ...s.reverse().map(a => pt(a, e.ri))]; };
const courbesPts = e => [...Array(20)].map((_, i) => [...Array(25)].map((_, q) => { const u = q / 24; return [e.x + e.w * u, e.y + e.h * (.25 + .42 * Math.sin(u * 5.2 + i * .07) * (1 - i / 34)) + i * 7 * (1 - u * .8)]; }));
function boiteLogo(e, logo) { const r = logo.ratio || 4.5, h = Math.min(e.h, e.w / r), w = h * r, sur = e.fond !== "blanc"; return { x: e.al === "r" ? e.x + e.w - w : e.x, y: e.y + (e.h - h) / 2, w, h, puce: logo.fonce !== sur }; }
function enHtml(els, P, logo) { const W = []; let html = "";
  const texte = (e, x, y, w, h) => { const pa = [].concat(e.t).map(t => `<div${e.pa ? ` style="margin-bottom:${e.pa}px"` : ""}>${bouts(t).map(r => `<span style="${r.b ? "font-weight:700;" + (e.cb ? `color:${e.cb};` : "") : ""}${r.i ? "font-style:italic;" : ""}${r.a ? `color:${e.ca || P.accentT};` : ""}">${esc(r.t)}</span>`).join("")}</div>`).join("");
    return `<div class="x" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;font:${e.it ? "italic " : ""}${e.b ? 700 : 400} ${e.sz * 4 / 3}px/${e.lh} ${e.f},Arial,sans-serif;color:${e.c || "#222"};text-align:${({ c: "center", r: "right" })[e.al] || "left"};justify-content:${({ m: "center", b: "flex-end" })[e.va] || "flex-start"}">${pa}</div>`; };
  const svg = s => W.push(s), vide = () => { if (W.length) { html += `<svg viewBox="0 0 1280 720" width="1280" height="720">${W.join("")}</svg>`; W.length = 0; } }, pts = a => a.map(p => p.map(v => v.toFixed(1)).join(" ")).join("L");
  for (const e of els.flatMap(e => e.k === "c" ? graphSvg(e) : e.k === "tab" ? tableSvg(e) : [e])) {
    if (e.k === "r") { if (e.fill || e.st) svg(e.s ? `<path d="M${pts(FORMES[e.s](e.w, e.h).map(([a, b]) => [e.x + (e.fx ? e.w - a : a), e.y + b]))}Z" fill="${e.fill}"/>` : `<rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="${Math.min(e.r || 0, e.w / 2, e.h / 2)}" fill="${e.fill || "none"}"${e.st ? ` stroke="${e.st}" stroke-width="${e.sw || 1}"` : ""}/>`); if (e.t !== undefined) { vide(); const m = e.mx ?? 14; html += texte({ al: "c", va: "m", ...e }, e.x + m, e.y, e.w - 2 * m, e.h); } }
    else if (e.k === "l") svg(`<line x1="${e.x1}" y1="${e.y1}" x2="${e.x2}" y2="${e.y2}" stroke="${e.c}" stroke-width="${e.w}"/>`);
    else if (e.k === "pl") svg(`<path d="M${pts(e.pts)}" fill="none" stroke="${e.c}" stroke-width="${e.w}" stroke-linejoin="round"/>`);
    else if (e.k === "i") svg(`<g transform="translate(${e.x} ${e.y}) scale(${e.s / 24})" fill="none" stroke="${e.c}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${IC[e.n] || ""}</g>`);
    else if (e.k === "g") svg(`<path d="${courbesPts(e).map(l => "M" + pts(l)).join("")}" fill="none" stroke="${e.c}" stroke-width=".9" opacity="${e.op || .3}"/>`);
    else if (e.k === "a") svg(`<path d="M${pts(anneauPts(e))}Z" fill="${e.fill}"/>`);
    else if (e.k === "logo") { if (!logo) continue; const b = boiteLogo(e, logo); if (b.puce) svg(`<rect x="${b.x - 8}" y="${b.y - 6}" width="${b.w + 16}" height="${b.h + 12}" rx="6" fill="${logo.fonce ? P.fonce : BLANC}"/>`); svg(`<image href="${logo.src}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/>`); }
    else if (e.k === "img") svg(e.src ? `<image href="${e.src}" x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" preserveAspectRatio="xMidYMid meet"/>` : `<rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" fill="${P.panneau}"/>`);
    else if (e.k === "t") { vide(); html += texte(e, e.x, e.y, e.w, e.h); } }
  vide(); return `<div class="slide">${html}</div>`; }
/* Tableau : l = lignes de cellules, ws = largeurs, hs = hauteurs, st(i, j) = style de la cellule */
function tableSvg(e) { const o = []; let y = e.y; e.l.forEach((l, i) => { let x = e.x; l.forEach((c, j) => { const s = e.st(i, j); if (s.fill) o.push(R(x, y, e.ws[j], e.hs[i], s.fill)); o.push(T(x + 10 + e.air[j], y, e.ws[j] - 20 - e.air[j], e.hs[i], c, { f: e.f, lh: e.f === "Poppins" ? 1.5 : 1.2, va: "m", ...s })); x += e.ws[j]; }); y += e.hs[i]; const b = e.bord?.(i); if (b) o.push(L(e.x, y, e.x + e.ws.reduce((a, v) => a + v), y, b[0], b[1])); }); return o; }
/* Répartit largeurs et hauteurs selon le texte et trouve la taille qui tient */
function table(x, y, w, h, l, st, o = {}) { const n = Math.max(...l.map(r => r.length)); l = l.map(r => [...r, ...Array(n - r.length).fill("")]); const f = o.f, il = f === "Poppins" ? 1.5 : 1.2, sty = (i, j, sz) => ({ sz, ...st(i, j) }), air = [...Array(n)].map((_, j) => j && l.length > 1 && st(1, j - 1).al === "r" && st(1, j).al !== "r" ? 22 : 0);
  const mot = (s, b) => Math.max(0, ...nu(s).split(" ").map(m => largeur(m, f, b))), tout = (s, b) => largeur(nu(s).replace(/ /g, " "), f, b); let sz = o.sz || 16, hs, ws;
  for (; ; sz -= .5) { const px = (i, j, g) => Math.max(...l.map((r, i) => { const s = sty(i, j, sz); return g(r[j] || "", s.b) * s.sz * 4 / 3 * 1.04 + 24 + air[j]; })), mn = [...Array(n)].map((_, j) => px(0, j, mot)), nt = [...Array(n)].map((_, j) => Math.max(mn[j], px(0, j, tout))), som = a => a.reduce((x, y) => x + y, 0);
    if (som(nt) <= w) ws = nt.map(v => v + (w - som(nt)) * (v + 60) / (som(nt) + 60 * n)); else if (som(mn) <= w) ws = mn.map((v, j) => v + (w - som(mn)) * Math.sqrt(nt[j] - v) / som(nt.map((q, i) => Math.sqrt(q - mn[i])))); else { if (sz > 8) continue; ws = mn.map(v => v / som(mn) * w); }
    hs = l.map((r, i) => Math.max(...r.map((c, j) => { const s = sty(i, j, sz), m = mesurer({ t: c || " ", w: ws[j] - 20 - air[j], f, lh: il, b: s.b }, s.sz); return m ? m.h + (i ? 16 : 12) : 999; }))); if (som(hs) <= h || sz <= 8) break; }
  const reste = h - hs.reduce((a, b) => a + b), serre = reste < 0, plus = Math.min(Math.max(0, reste) / l.length, o.air ?? 44); hs = hs.map((v, i) => v + plus * (i ? 1 : .4)); return { k: "tab", air, x, y, w, l, ws, hs, f, st: (i, j) => sty(i, j, sz), bord: o.bord, h: hs.reduce((a, b) => a + b), serre }; }
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, lumi = h => { const [r, g, b] = hx(h).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
/* Mêmes mesures que graphSvg, pour que le graphique natif tombe au même endroit que l'aperçu */
function cadreGraph(c) { const n = c.cats.length, sz = c.sz || 13, Y0 = c.leg ? hautLeg(c) : 0; if (c.type === "anneau") return {};
  const cas = c.type === "cascade" ? cascade(c) : null, all = cas ? cas.flatMap(q => [q.bas, q.bas + q.h]) : c.type === "pile" ? c.cats.map((_, i) => c.series.reduce((a, s) => a + (s.v[i] || 0), 0)) : c.series.flatMap(s => s.v).filter(isFinite), mx = Math.max(0, ...all) * 1.02, mn = Math.min(0, ...all) * 1.02, k = c.series.length;
  if (c.type === "bar") { const lg = Math.min(c.w * .42, Math.max(...c.cats.map(q => largeur(q, c.f, 0))) * sz * 4 / 3 + 14), W = c.w - lg - 84, sl = (c.h - Y0) / n, tot = Math.min(sl * .68, 54), pg = mn < 0 ? 58 : 0; return { lay: [lg / c.w, Y0 / c.h, W / c.w, (c.h - Y0) / c.h], mx, mn: mn - pg * (mx - mn) / (W - pg), szc: Math.round(sz * 100), gap: Math.min(500, Math.round((sl - tot) / (tot / k) * 100)), haut: () => 99 }; }
  const hc = hautCat(c, n), top = Y0 + 26, bas = c.h - hc - (mn < 0 ? 22 : 0), emp = cas || c.type === "pile", g = n > 12 ? .25 : k > 1 && c.type === "col" ? .3 : .42;
  const sous = mn < 0 && !emp ? 22 : 0; return { lay: [0, top / c.h, 1, (bas + sous - top) / c.h], mx, mn: mn - sous * (mx - mn) / (bas - top), szc: Math.round(tailleCat(c, n) * 100), gap: Math.round(g / ((1 - g) / (emp ? 1 : k)) * 100), haut: v => v / ((mx - mn) || 1) * (bas - top) }; }

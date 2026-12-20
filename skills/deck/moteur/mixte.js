/* Deck mélangé : une page peut avoir son style et sa forme. Sans interface, utilisable par la commande.
   Entrée du deck : { u, ref (n° de page du contenu, ou null pour une page blanche), st (style), fo (forme, "" = telle quelle), nt (notes), titre, cad (cadres) } */
"use strict";
const copieL = l => Object.assign([...l], { fort: l.fort });
const estNum = s => isFinite(num(s)) && /\d/.test(String(s));
/* ---------------------------------------------------------------- données d'une page, pour passer d'une forme à l'autre */
function donneesPage(p) {
  const t = (tetes, rows, unit = "") => ({ kind: "table", tetes, rows: rows.map(copieL), unit }), L = l => ({ kind: "liste", items: l });
  if (p.type === "tableau") return t(p.tetes.length ? p.tetes : ["", ...Array(Math.max(...p.lignes.map(r => r.length)) - 1).fill("")], p.lignes);
  if (p.type === "graphique" && p.graphs[0]) { const g = p.graphs[0]; return t(["", ...g.tetes], g.lignes, g.o.unite || ""); }
  if (p.type === "chiffre" && p.lignes.length) return t(["", p.o.repere || "Avant", p.o.actuel || "Actuel"], p.lignes);
  if (p.type === "avantapres") return t(["", "Avant", "Après"], p.lignes.map(l => [l[0], l[1], l[2]]), p.lignes[0]?.[3] || "");
  if (p.type === "comparer" && p.lignes.length) return t(["", ...p.tetes], p.lignes);
  if (p.type === "sommaire") return L(p.lignes.map(l => ({ titre: l[0], texte: l[1] || "", ic: l[2] || "" })));
  if (p.type === "cartes") return L(p.lignes.map(l => ({ titre: l[0], texte: l[1] || "", chiffre: l[2] || "", ic: l[3] || "" })));
  if (p.type === "etapes") return L(p.lignes.map(l => ({ quand: l[0], titre: l[1] || "", texte: l[2] || "" })));
  return null; }
const colNum = d => { const k = Math.max(0, ...d.rows.map(r => r.length - 1)); return [...Array(k)].map((_, j) => d.rows.filter(r => estNum(r[j + 1])).length > d.rows.length / 2 ? j + 1 : 0).filter(Boolean); };
/* Formes possibles avec les mêmes données, la forme actuelle en premier */
function formesPossibles(p) {
  const d = donneesPage(p), o = []; if (!d) return [];
  if (d.kind === "table") { const cn = colNum(d), n = d.rows.length, num = cn.length > 0;
    if (n <= 12) o.push("tableau"); if (num && n >= 2) o.push("graphique:colonnes", "graphique:barres"); if (num && n >= 3) o.push("graphique:ligne"); if (cn.length === 1 && n >= 2 && n <= 8 && d.rows.every(r => num_(r[1]) >= 0)) o.push("graphique:anneau");
    if (num && n <= 6) o.push("chiffre"); if (cn.length >= 2 && n <= 6) o.push("avantapres"); if (n >= 2 && n <= 6) o.push("cartes"); if (n >= 2 && n <= 5) o.push("sommaire"); }
  else { const n = d.items.length; if (n >= 1 && n <= 5) o.push("sommaire"); if (n >= 2 && n <= 6) o.push("cartes", "etapes"); o.push("tableau"); }
  const cle = p.type === "graphique" ? "graphique:" + (p.graphs[0]?.type || "colonnes") : p.type;
  return [...new Set([cle, ...o.filter(f => f !== p.type)])].filter(f => f === cle || f.split(":")[0] !== p.type || f.startsWith("graphique:")); }
const num_ = s => { const v = num(s); return isFinite(v) ? v : 0; };
const ordreFormes = p => { const a = (p.o?.aussi || "").split(/[,;]/).map(s => sansAccent(s).replace(/[^a-z]/g, "")).filter(Boolean), f = formesPossibles(p); if (!f.length) return f;
  const vers = x => f.find(q => q.split(":")[0] === x || sansAccent(q) === x), pref = a.map(vers).filter(Boolean); return [f[0], ...new Set([...pref, ...f.slice(1)].filter(q => q !== f[0]))].map(q => ({ f: q, aussi: pref.includes(q) })); };
const NOMS_FORMES = { tableau: "Tableau", "graphique:colonnes": "Colonnes", "graphique:barres": "Barres", "graphique:ligne": "Courbe", "graphique:anneau": "Anneau", chiffre: "Chiffre", avantapres: "Avant et après", cartes: "Cartes", sommaire: "Sommaire", etapes: "Étapes", graphique: "Graphique", comparer: "Comparer", causes: "Causes", decisions: "Décisions", matrice: "Matrice", calendrier: "Calendrier", citation: "Citation", image: "Image", fin: "Fin", blanche: "Page blanche" };
function convertir(p, forme) {
  const d = donneesPage(p), [type, sous] = (forme || "").split(":"); if (!d || !type) return p;
  const q = { ...p, type, lignes: [], tetes: [], grands: [], graphs: [], o: { ...p.o }, passe: [], choix: undefined }; delete q.message_; q.message = p.message;
  if (d.kind === "table") { const cn = colNum(d), rows = d.rows, u = d.unit || (rows[0] && cn[0] ? (/^\s*\$/.test(rows[0][cn[0]]) ? "$" : unite(rows[0][cn[0]])) : "");
    if (type === "tableau") { q.tetes = d.tetes; q.lignes = rows; }
    else if (type === "graphique") { q.graphs = [{ type: sous || "colonnes", titre: "", sous: "", tetes: d.tetes.slice(1), lignes: rows, o: { unite: u } }]; q.grands = p.grands; q.o.texte = p.o.texte; }
    else if (type === "chiffre") { q.lignes = rows.map(r => [r[0], r[cn[0]] ?? r[1], cn[1] ? r[cn[1]] : undefined].filter(x => x !== undefined)); if (cn[1]) { q.o.repere = d.tetes[cn[0]]; q.o.actuel = d.tetes[cn[1]]; } const f = rows.find(r => r.fort) || rows[0], v = f[cn[cn.length - 1] || 1]; q.grands = p.grands.length ? p.grands : [Object.assign([nbfSafe(v, u), f[0]], { fort: false })]; }
    else if (type === "avantapres") q.lignes = rows.map(r => [r[0], r[cn[0]], r[cn[1]], u, ""]);
    else if (type === "cartes") q.lignes = rows.map(r => cn.length ? [r[0], d.tetes[cn[0]] || "", r[cn[0]]] : [r[0], r.slice(1).join(" · "), ""]);
    else if (type === "sommaire") q.lignes = rows.map(r => [r[0], cn.length ? r.slice(1).join(" · ") : r.slice(1).join(" · ")]); }
  else { const it = d.items;
    if (type === "sommaire") q.lignes = it.map(x => [x.titre, x.texte, x.ic || ""]); else if (type === "cartes") q.lignes = it.map(x => [x.titre, x.texte, x.chiffre || x.quand || "", x.ic || ""]);
    else if (type === "etapes") q.lignes = it.map((x, i) => [x.quand || x.chiffre || `Étape ${i + 1}`, x.titre, x.texte]); else if (type === "tableau") q.lignes = it.map(x => [x.titre, x.texte]); }
  q.lignes = q.lignes.map(l => Object.assign(l.map(x => x ?? ""), { fort: l.fort })); return q; }
const nbfSafe = (v, u) => { const n = num(v); return isFinite(n) ? String(v) : String(v); };
/* ---------------------------------------------------------------- Excel collé : cellules séparées par des tabulations */
function lireTsv(txt) {
  const lignes = []; let l = [], c = "", q = false; const T = String(txt).replace(/\r/g, "");
  for (let i = 0; i < T.length; i++) { const x = T[i]; if (q) { if (x === '"' && T[i + 1] === '"') { c += '"'; i++; } else if (x === '"') q = false; else c += x; } else if (x === '"' && !c) q = true; else if (x === "\t") { l.push(c); c = ""; } else if (x === "\n") { l.push(c); lignes.push(l); l = []; c = ""; } else c += x; }
  if (c || l.length) { l.push(c); lignes.push(l); }
  const rows = lignes.map(r => r.map(s => fixeNombre(s.replace(/[\u00a0\u202f]/g, " ").trim()))).filter(r => r.some(Boolean)); return rows.length ? rows : null; }
/* « 1,234.50 $ » (anglais) devient « 1234,50 $ » ; « 1 234,5 % » reste tel quel */
const fixeNombre = s => /^\$?\s*-?\d{1,3}(,\d{3})+(\.\d+)?\s*[$%]?$/.test(s) ? s.replace(/,/g, "").replace(".", ",") : /^\$?\s*-?\d+\.\d+\s*[$%]?$/.test(s) ? s.replace(".", ",") : s;
function grapheDeTsv(tsv, type) {
  const r = lireTsv(tsv); if (!r || r.length < 2 || Math.max(...r.map(x => x.length)) < 2) return null;
  const annees = r[0].slice(1).every(s => /^(19|20)\d\d$/.test(s)), entete = annees || !r[0].slice(1).every(estNum), tetes = entete ? r[0].slice(1) : [], corps = entete ? r.slice(1) : r, k = Math.max(...corps.map(x => x.length)), lignes = corps.map(x => Object.assign([...x, ...Array(k - x.length).fill("")].map(s => s.replace(/^\$\s*/, "")), { fort: false }));
  const prem = corps.flatMap(x => x.slice(1)).find(estNum), u = prem ? (/^\$/.test(prem) ? "$" : unite(prem.replace(/^\$\s*/, ""))) : "", numerique = lignes.filter(x => x.slice(1).some(estNum)).length > lignes.length / 2;
  return { numerique, g: { type: type || "colonnes", titre: "", sous: "", tetes: tetes.length ? tetes : [], lignes, o: { unite: u } }, tetes: entete ? r[0] : [], lignes: corps }; }
/* ---------------------------------------------------------------- page blanche */
const defCad = (cs = []) => { const n = cs.length, c = n <= 3 ? n : Math.ceil(n / 2), rg = Math.ceil(n / c || 1); return cs.map((t, i) => { const r = Math.floor(i / c), j = i % c, k = Math.min(c, n - r * c); return { t, fx: j / k + (j ? .015 : 0), fy: r / rg + (r ? .02 : 0), fw: 1 / k - .015, fh: 1 / rg - .02 }; }); };
const cadresDe = p => p.cad || defCad(p.cadres);
COMMUN.blanche = (P, p, z, S, D) => { const o = [];
  cadresDe(p).forEach(c => { const x = z.x + c.fx * z.w, y = z.y + c.fy * z.h, w = c.fw * z.w, h = c.fh * z.h, g = c.tsv ? grapheDeTsv(c.tsv, c.ty) : null;
    if (g?.numerique) { const th = c.t ? 30 : 0; if (c.t) o.push(T(x, y, w, th, c.t, { sz: S.tete.sz, min: 10.5, b: 1, f: S.tete.f, c: P.encre, va: "b", lh: 1.2 })); o.push({ ...donnees(g.g, P, S), x, y: y + th + 6, w, h: h - th - 6, sz: 13 }); }
    else if (g) o.push(...COMMUN.tableau(P, { tetes: g.tetes, lignes: g.lignes, o: {}, graphs: [] }, { x, y, w, h }, S));
    else o.push(R(x, y, w, h, pale(P.panneau, .6), { st: P.barres, sw: 1.5, r: S.r ? 14 : 0, t: c.t || "Un cadre", c: P.muted, sz: 18, min: 11, al: "c", va: "m" })); });
  return o; };
/* ---------------------------------------------------------------- style de chaque page */
const styleDe = id => STYLES.find(s => s.id === (id === "mck" ? "mbb" : id)); // « mck » : ancien nom, encore lu
/* Uniformiser : cadre, titres et polices du style de base, corps de page du style choisi. Les pages pleine largeur gardent leur style. */
function composerMixte(D, p, S, base, uni, P) {
  let Se = S, garde = "";
  if (uni && base.id !== S.id) { if (PLEIN[p.type]) Se = base; else if (PLEINS[S.id]?.[p.type]) garde = "pleine"; else Se = { ...S, cadre: base.cadre, ft: base.ft, fx: base.fx, cid: base.id }; }
  const avecCid = X => X.cid ? X : Object.assign(Object.create(Object.getPrototypeOf(X)), X, { cid: X.id });
  Se = avecCid(Se); let comp = composer(D, p, Se, P);
  /* le corps d'un style dans le cadre d'un autre peut ne pas tenir : la page garde alors son propre style */
  if (Se.cid !== S.id && Se !== base && comp.al.length) { const propre = avecCid(S), c2 = composer(D, p, propre, P); if (c2.al.length < comp.al.length) { Se = propre; comp = c2; garde = "trop"; } }
  return { comp, S: Se, garde }; }
function pageDe(D, e) {
  const src = e.ref == null ? null : D.pages[e.ref];
  if (!src || src.type === "blanche") return { type: "blanche", titre: e.titre ?? src?.titre ?? "", court: "", sec: src?.sec || 0, lignes: [], tetes: [], grands: [], graphs: [], notes: src?.notes || [], o: {}, cadres: [], cad: e.cad || [], n: e.ref == null ? 0 : e.ref + 1 };
  return e.fo ? convertir(src, e.fo) : src; }
const zoneDe = (D, e, base, uni, P) => { const p = pageDe(D, e), S = composerMixte(D, p, styleDe(e.st) || base, base, uni, P).S; return S.cadre(P, p, D).z; };
function planDeck(D, deck, base, uni, P, travail) {
  const pages = [], plan = [];
  deck.forEach(e => { const p = pageDe(D, e), S = styleDe(e.st) || base, q = composerMixte(D, p, S, base, uni, P); pages.push(p); plan.push({ S: q.S, comp: q.comp, garde: q.garde, plus: travail && e.nt ? e.nt.split(/\n+/).filter(x => x.trim()) : [] }); });
  return { pages, plan }; }
async function exporterDeck(D, deck, base, uni, pal, travail) { const { pages, plan } = planDeck(D, deck, base, uni, pal.P, travail); return versPptx(D, base, pal, pages, plan); }

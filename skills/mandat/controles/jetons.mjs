// jetons.mjs : tableau des jetons par étape d'un mandat, lu dans les journaux de Claude Code.
// Usage : node jetons.mjs "<dossier du mandat>"
// Ne sort que des nombres et des noms d'étapes : jamais le contenu des journaux.
// Option d'essai : la variable JETONS_PROJETS remplace le dossier des journaux (~/.claude/projects).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dossierArg = process.argv[2];
if (!dossierArg || !fs.existsSync(dossierArg) || !fs.statSync(dossierArg).isDirectory()) { console.log('Usage : node jetons.mjs "<dossier du mandat>"'); process.exit(2); }
const mandat = path.resolve(dossierArg);
const projets = process.env.JETONS_PROJETS || path.join(os.homedir(), ".claude", "projects");
if (!fs.existsSync(projets)) { console.log("Journaux introuvables : " + projets); process.exit(0); }

/* Étapes : fichiers de sortie, plafond visé du tableau de PLAN.md (en jetons) */
const ETAPES = [
  { nom: "1 Cadrer", fichiers: ["1-cadrage.md"], plafond: 8000 },
  { nom: "2 Arbre MECE", fichiers: ["2-arbre.md"], plafond: 8000 },
  { nom: "3 Analyser", fichiers: ["3-analyses.md", "preuves.csv"], plafond: 60000 },
  { nom: "4 Contester", fichiers: ["4-contestation.md"], plafond: 20000 },
  { nom: "4b Classeur", fichiers: ["livrable.md"], plafond: 60000 },
  { nom: "5 Histoire", fichiers: ["histoire.txt"], plafond: 6000 },
  { nom: "6 Contenu", fichiers: ["contenu.txt"], plafond: 8000 },
  { nom: "7-9 Deck", fichiers: ["mon-deck.json", "*.pptx"], plafond: 3000 },
];

const norm = s => s.replace(/\\\\/g, "/").replace(/\\/g, "/").toLowerCase();
const dernier = norm(mandat).split("/").filter(Boolean).pop();
const deux = norm(mandat).split("/").filter(Boolean).slice(-2).join("/");
// variantes telles qu'elles s'écrivent dans une ligne JSON brute
const variantes = [...new Set([deux, deux.replace(/\//g, "\\\\"), deux.replace(/\//g, "\\")])];
const brutContient = txt => { const t = txt.toLowerCase(); return variantes.some(v => t.includes(v)); };

/* ---------- fichiers de journaux ---------- */
function tousLesJsonl(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) tousLesJsonl(p, out); else if (e.name.endsWith(".jsonl")) out.push(p); }
  return out;
}
// Seuil : un journal modifié avant la naissance du plus ancien fichier du mandat ne peut pas l'avoir écrit
const fichiersMandat = fs.readdirSync(mandat).map(n => fs.statSync(path.join(mandat, n)));
const seuil = Math.min(...fichiersMandat.map(s => Math.min(s.birthtimeMs, s.mtimeMs)), fs.statSync(mandat).birthtimeMs) - 3600e3;

const msgs = new Map(); // id du message -> { t, entree, cache_ecrit, cache_lu, sortie }
const ecritures = {}; // nom de fichier de sortie -> moment (ms) le plus tôt
let debut = Infinity, fin = 0, nbJournaux = 0, nbAgents = 0;
const motif = nom => nom.startsWith("*") ? "[^\\s\"'\\\\/]*" + nom.slice(1).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : nom.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const noms = ETAPES.flatMap(e => e.fichiers);
const reBash = Object.fromEntries(noms.map(n => { const m = motif(n); return [n, new RegExp(`(>>?\\s*["']?[^\\s"']*${m})|(\\btee\\b[^\\n]*${m})|(\\b(cp|mv|copy|move|Copy-Item|Move-Item)\\b[^\\n]*${m})|((Set|Add)-Content[^\\n]*${m})|(Out-File[^\\n]*${m})|(writeFile\\w*[^\\n]*${m})`, "i")]; }));
const reNom = Object.fromEntries(noms.map(n => [n, new RegExp(`(^|/)${motif(n)}$`, "i")]));

const journaux = [];
for (const f of tousLesJsonl(projets)) {
  let st; try { st = fs.statSync(f); } catch { continue; }
  if (st.mtimeMs < seuil) continue;
  let txt; try { txt = fs.readFileSync(f, "utf8"); } catch { continue; }
  if (!brutContient(txt)) continue;
  const J = { f, agent: /[\\/]subagents[\\/]/.test(f), ecrit: false, parle: Infinity, premier: Infinity, msgs: new Map() }; journaux.push(J);
  for (const l of txt.split("\n")) {
    if (!l || l[0] !== "{") continue;
    const t0 = l.match(/"timestamp":"([^"]+)"/); const ts = t0 ? Date.parse(t0[1]) : NaN;
    if (!isNaN(ts)) { J.premier = Math.min(J.premier, ts); if (brutContient(l)) J.parle = Math.min(J.parle, ts); }
    if (!l.includes('"type":"assistant"')) continue;
    let o; try { o = JSON.parse(l); } catch { continue; }
    const m = o.message; if (!m || !m.usage || isNaN(ts)) continue;
    const id = m.id || o.requestId || o.uuid, u = m.usage;
    const cur = J.msgs.get(id) || { t: ts, entree: 0, cache_ecrit: 0, cache_lu: 0, sortie: 0 };
    cur.t = Math.min(cur.t, ts);
    cur.entree = Math.max(cur.entree, u.input_tokens || 0); cur.cache_ecrit = Math.max(cur.cache_ecrit, u.cache_creation_input_tokens || 0);
    cur.cache_lu = Math.max(cur.cache_lu, u.cache_read_input_tokens || 0); cur.sortie = Math.max(cur.sortie, u.output_tokens || 0);
    J.msgs.set(id, cur);
    if (Array.isArray(m.content)) for (const c of m.content) {
      if (c.type !== "tool_use" || !c.input) continue;
      const outil = c.name || "";
      if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(outil)) {
        const p = norm(String(c.input.file_path || c.input.path || ""));
        if (p.includes(dernier + "/")) for (const n of noms) if (reNom[n].test(p)) { J.ecrit = true; ecritures[n] = Math.min(ecritures[n] ?? Infinity, ts); }
      } else if (/^(Bash|PowerShell)$/.test(outil)) {
        const cmd = norm(String(c.input.command || ""));
        if (cmd.includes(dernier)) for (const n of noms) if (reBash[n].test(cmd)) { J.ecrit = true; ecritures[n] = Math.min(ecritures[n] ?? Infinity, ts); }
      }
    }
  }
}

/* On garde les journaux qui ont écrit un fichier du mandat, à partir du moment où ils en parlent, et les agents partis après le début du mandat.
   Une session ou un agent qui nomme seulement le dossier ne compte pas. */
const auteurs = journaux.filter(j => j.ecrit); debut = Math.min(Infinity, ...auteurs.map(j => j.parle));
for (const j of auteurs.length ? journaux.filter(j => j.ecrit || j.agent && j.premier >= debut) : journaux) {
  nbJournaux++; if (j.agent) nbAgents++; if (!auteurs.length) debut = Math.min(debut, j.parle);
  for (const [id, m] of j.msgs) if (m.t >= (j.ecrit ? j.parle : 0)) { msgs.set(id, m); fin = Math.max(fin, m.t); }
}

/* ---------- fins d'étapes ---------- */
const presents = new Set(fichiersMandat.length ? fs.readdirSync(mandat) : []);
const finDe = e => {
  const t = [];
  for (const n of e.fichiers) {
    if (ecritures[n] !== undefined) { t.push(ecritures[n]); continue; }
    const reel = n.startsWith("*") ? [...presents].find(x => x.toLowerCase().endsWith(n.slice(1))) : presents.has(n) ? n : null;
    if (reel) { const s = fs.statSync(path.join(mandat, reel)); t.push(Math.min(s.birthtimeMs || s.mtimeMs, s.mtimeMs)); } // sinon : la création du fichier
  }
  // une étape à plusieurs fichiers finit quand le dernier des fichiers trouvés est écrit
  return t.length ? Math.max(...t) : null;
};
const lignes = [];
let prec = debut === Infinity ? 0 : debut - 1;
const liste = [...msgs.values()].filter(m => m.t >= prec);
const somme = ms => ms.reduce((a, m) => ({ entree: a.entree + m.entree + m.cache_ecrit, cache: a.cache + m.cache_lu, sortie: a.sortie + m.sortie, n: a.n + 1 }), { entree: 0, cache: 0, sortie: 0, n: 0 });
for (const e of ETAPES) {
  let f = finDe(e);
  if (f === null) { lignes.push({ nom: e.nom, plafond: e.plafond, vide: true }); continue; }
  f = Math.max(f, prec);
  const s = somme(liste.filter(m => m.t > prec && m.t <= f)); prec = f;
  lignes.push({ nom: e.nom, plafond: e.plafond, ...s, ensemble: !s.n });
}
const reste = somme(liste.filter(m => m.t > prec));
if (reste.n) lignes.push({ nom: "Après la dernière étape terminée", plafond: null, ...reste });

/* ---------- affichage ---------- */
const k = n => n >= 1000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(".", ",") + " k" : String(n);
const col = (s, w, droite = true) => droite ? String(s).padStart(w) : String(s).padEnd(w);
const sortie = [];
sortie.push(`Jetons du mandat « ${path.basename(mandat)} » · ${nbJournaux} journal(aux) dont ${nbAgents} d'agents · ${liste.length} réponses comptées une fois chacune`);
if (!nbJournaux) { sortie.push("Aucun journal ne parle de ce dossier : rien à compter."); console.log(sortie.join("\n")); process.exit(0); }
sortie.push(col("Étape", 33, false) + col("entrée", 9) + col("cache lu", 10) + col("sortie", 9) + col("total", 9) + col("avec cache", 11) + col("plafond", 9));
let T = { entree: 0, cache: 0, sortie: 0 };
for (const l of lignes) {
  if (l.vide) { sortie.push(col(l.nom, 33, false) + col("non terminée", 38) + col(k(l.plafond), 9)); continue; }
  if (l.ensemble) { sortie.push(col(l.nom, 33, false) + col("écrite avec l'étape précédente", 38) + col(k(l.plafond), 9)); continue; }
  const tot = l.entree + l.sortie; T.entree += l.entree; T.cache += l.cache; T.sortie += l.sortie;
  sortie.push(col(l.nom, 33, false) + col(k(l.entree), 9) + col(k(l.cache), 10) + col(k(l.sortie), 9) + col(k(tot), 9) + col(k(tot + l.cache), 11) + col(l.plafond ? k(l.plafond) + (tot > l.plafond ? " !" : "") : "", 9));
}
sortie.push(col("Total", 33, false) + col(k(T.entree), 9) + col(k(T.cache), 10) + col(k(T.sortie), 9) + col(k(T.entree + T.sortie), 9) + col(k(T.entree + T.sortie + T.cache), 11));
sortie.push("entrée = jetons envoyés au prix plein, nouveaux ou écrits dans le cache. cache lu = relecture du cache, bon marché mais compté à chaque réponse : il gonfle beaucoup les chiffres.");
sortie.push("total = entrée + sortie, sans la lecture de cache : c'est lui qu'on compare au plafond (« ! » = dépassé). avec cache = total + cache lu.");
sortie.push("Une étape finit quand son fichier de sortie est écrit. Si la session a servi à autre chose entre-temps, ces jetons-là sont comptés aussi.");
console.log(sortie.join("\n"));

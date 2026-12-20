/* Essais de la Deck Factory : node essais.mjs [dossier d'essai] [--powerpoint]
   Fabrique un contenu à partir de exemple.txt, ouvre la page dans Edge sans fenêtre, essaie chaque geste (glisser, remplacer,
   réordonner, uniformiser, page blanche, collage Excel, notes, fermer et rouvrir), exporte un deck mélangé et le contrôle.
   Avec --powerpoint : ouvre ce .pptx dans le vrai PowerPoint (lecture seule, sans fenêtre) par essais-powerpoint.ps1.
   N'écrit que dans le dossier d'essai. N'arrête que l'Edge lancé ici, par son numéro. */
import { readFileSync as lire, writeFileSync as ecrire, existsSync as existe, mkdirSync, mkdtempSync, rmSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { inflateRawSync } from "node:zlib";

const ICI = dirname(fileURLToPath(import.meta.url)), arg = process.argv.slice(2), DOS = resolve(arg.find(a => !a.startsWith("--")) || join(ICI, "..", "..", "essai", "deck-c")); mkdirSync(DOS, { recursive: true });
const NODE = process.execPath, resultats = [], ok = (nom, cond, detail = "") => { resultats.push([!!cond, nom, detail]); console.log(`${cond ? "OK     " : "ÉCHEC  "} ${nom}${detail ? " : " + detail : ""}`); };
const attendre = ms => new Promise(r => setTimeout(r, ms));
/* petit lecteur de zip : liste et lit les fichiers d'un .pptx */
function zip(buf) { const fin = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), n = buf.readUInt16LE(fin + 10); let p = buf.readUInt32LE(fin + 16); const f = {};
  for (let i = 0; i < n; i++) { const m = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42), nom = buf.toString("utf8", p + 46, p + 46 + nl);
    f[nom] = () => { const d0 = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), dd = buf.subarray(d0, d0 + cs); return m === 0 ? dd : inflateRawSync(dd); }; p += 46 + nl + xl + cl; } return f; }

/* ---------------------------------------------------------------- Edge sans fenêtre */
async function lancer(profil, largeur = 1366, hauteur = 768) {
  const exe = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existe), port = join(profil, "DevToolsActivePort"); rmSync(port, { force: true });
  const pr = spawn(exe, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "--no-first-run", "--disable-extensions", `--window-size=${largeur},${hauteur}`, "about:blank"], { stdio: "ignore" });
  for (let i = 0; i < 200 && !existe(port); i++) await attendre(50); await attendre(150);
  const p = lire(port, "utf8").split("\n")[0], cible = (await (await fetch(`http://127.0.0.1:${p}/json/list`)).json()).find(t => t.type === "page"), ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const att = new Map(), ev = [], erreurs = []; ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { const a = att.get(d.id); att.delete(d.id); d.error ? a[1](Error(d.error.message)) : a[0](d.result); } else { if (d.method === "Runtime.exceptionThrown") erreurs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); ev.forEach(f => f(d)); } };
  const dire = (method, params = {}) => new Promise((r, j) => { att.set(++id, [r, j]); ws.send(JSON.stringify({ id, method, params })); });
  await dire("Page.enable"); await dire("Runtime.enable"); await dire("Emulation.setDeviceMetricsOverride", { width: largeur, height: hauteur, deviceScaleFactor: 1, mobile: false });
  const nav = { pr, erreurs, dire,
    async ouvrir(f) { const pret = new Promise(r => ev.push(d => d.method === "Page.loadEventFired" && r())); await dire("Page.navigate", { url: pathToFileURL(f).href }); await pret; await attendre(900); },
    async faire(f, ...a) { const r = await dire("Runtime.evaluate", { expression: `(${f})(${a.map(x => JSON.stringify(x)).join(",")})`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    taille: (w, h) => dire("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }),
    photo: async f => ecrire(f, Buffer.from((await dire("Page.captureScreenshot", { format: "png" })).data, "base64")),
    async touche(key, code, vk, modifiers = 0, texte) { const b = { key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers }; await dire("Input.dispatchKeyEvent", { type: texte ? "keyDown" : "rawKeyDown", ...b, ...(texte ? { text: texte } : {}) }); await dire("Input.dispatchKeyEvent", { type: "keyUp", ...b }); },
    async souris(type, x, y) { await dire("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 }); },
    async fermer() { await dire("Browser.close").catch(() => { }); await new Promise(r => { pr.on("exit", r); setTimeout(r, 3000); }); if (pr.exitCode === null) spawnSync("taskkill", ["/PID", String(pr.pid), "/T", "/F"]); } };
  return nav; }

/* ---------------------------------------------------------------- le contenu d'essai : exemple.txt, une page blanche en plus */
const brut = lire(join(ICI, "exemple.txt"), "utf8").replace(/\r/g, ""), CONT = join(DOS, "contenu.txt");
ecrire(CONT, brut.replace(/^(# tableau \|[^\n]*\n)/m, "$1preuve: P3, P7\naussi: graphique, cartes\n").replace(/^# fin/m, "# blanche | Ce qu'il reste à dessiner | Le reste à dessiner\ncadre: Graphique des ventes par région\ncadre: Tableau des marges\n\n# fin"));
rmSync(join(DOS, "mon-deck.json"), { force: true }); rmSync(join(DOS, "histoire-refus"), { recursive: true, force: true }); for (const f of readdirSync(DOS)) if (/Deck Factory\.html$|\.pptx$/.test(f)) rmSync(join(DOS, f), { force: true });
const lancerDeck = (...a) => spawnSync(NODE, [join(ICI, "deck.mjs"), ...a, "--sans-ouvrir"], { encoding: "utf8", cwd: DOS });
const sortie = lancerDeck(CONT, "--style", "pf", "--sans-pptx"), pageFactory = readdirSync(DOS).find(f => f.endsWith("Deck Factory.html"));
ok("deck.mjs écrit la page Deck Factory", pageFactory && /Deck Factory/.test(sortie.stdout), sortie.stdout.split("\n").slice(0, 3).join(" | "));
const PAGE = join(DOS, pageFactory), PROFIL = mkdtempSync(join(tmpdir(), "essais-edge-"));
/* histoire non approuvée : le moteur refuse */
const dossierH = join(DOS, "histoire-refus"); mkdirSync(dossierH, { recursive: true }); ecrire(join(dossierH, "contenu.txt"), brut); ecrire(join(dossierH, "histoire.txt"), "statut: à approuver\nquestion: x\n");
const refus = lancerDeck(join(dossierH, "contenu.txt"), "--sans-pptx"); ok("histoire non approuvée : deck.mjs refuse avec un message clair", refus.status === 1 && /pas approuvée/.test(refus.stderr) && !readdirSync(dossierH).some(f => f.endsWith(".html")), refus.stderr.trim().slice(0, 140));
ecrire(join(dossierH, "histoire.txt"), "statut: approuvé\nquestion: x\n"); const accord = lancerDeck(join(dossierH, "contenu.txt"), "--sans-pptx"); ok("histoire approuvée : deck.mjs part", accord.status === 0 && /pages/.test(accord.stdout), accord.stdout.split("\n")[0]);

let nav = await lancer(PROFIL);
try {
  await nav.ouvrir(PAGE);
  const q = e => nav.faire(`()=>${e}`), clic = s => nav.faire(`s=>{const e=document.querySelector(s);if(!e)throw Error("absent : "+s);e.click()}`, s), n = s => q(`document.querySelectorAll(${JSON.stringify(s)}).length`);
  const glisser = (src, cible, ou = "debut") => nav.faire(`(s,c,o)=>{const a=document.querySelector(s),b=document.querySelector(c);if(!a||!b)throw Error("absent : "+s+" ou "+c);const dt=new DataTransfer();a.dispatchEvent(new DragEvent("dragstart",{bubbles:true,dataTransfer:dt}));const r=b.getBoundingClientRect(),x=o==="fin"?r.right-2:r.left+3;for(const t of["dragover","drop"])b.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:r.top+5}));a.dispatchEvent(new DragEvent("dragend",{bubbles:true,dataTransfer:dt}))}`, src, cible, ou);
  const types = await q("D.pages.map(p=>p.type)"), idx = t => types.indexOf(t), ordre = () => q("etat.deck.map(e=>e.ref+':'+e.st+(e.fo?':'+e.fo:''))");
  ok("la page s'ouvre sans erreur", nav.erreurs.length === 0, nav.erreurs[0]);
  ok("pages du contenu listées, 5 versions en haut, « Mon deck » vide en bas", (await n("#liste .pg")) === types.length && (await n(".ver")) === 5 && (await n("#bande .it")) === 0, `${types.length} pages`);
  ok("vignettes dessinées seulement quand il le faut", (await q("window.__dessins")) < 20, `${await q("window.__dessins")} dessins au départ pour ${types.length} pages x 5 styles`);
  /* le balayage ne dessine que ce qu'on voit */
  /* glisser */
  const iT = idx("tableau"), iG = idx("graphique"), iC = idx("chiffre"), iS = idx("sommaire");
  await clic(`[data-src="${iS}"]`); await glisser('.ver[data-fid="vleger"]', "#bande", "fin"); ok("glisser une version dans Mon deck", (await ordre()).join() === `${iS}:leger`, (await ordre()).join());
  await clic(`[data-src="${iT}"]`); await clic('.ver[data-fid="vmbb"] .ajout'); await clic(`[data-src="${iG}"]`); await clic('.ver[data-fid="vaffiche"] .ajout'); await clic(`[data-src="${iC}"]`); await clic('.ver[data-fid="vquali"] .ajout');
  ok("le bouton Ajouter marche aussi", (await ordre()).join() === `${iS}:leger,${iT}:mbb,${iG}:affiche,${iC}:quali`, (await ordre()).join());
  /* remplacer / garder les deux */
  await clic(`[data-src="${iS}"]`); await glisser('.ver[data-fid="vmbb"]', "#bande", "fin");
  ok("une deuxième version de la même page demande de remplacer ou garder les deux", (await n("#attente [data-res]")) === 3 && (await q("etat.deck.length")) === 4);
  await clic('[data-res="remplacer"]'); ok("Remplacer garde la place et change le style", (await ordre())[0] === `${iS}:mbb` && (await q("etat.deck.length")) === 4, (await ordre())[0]);
  await glisser('.ver[data-fid="vleger"]', "#bande", "fin"); await clic('[data-res="deux"]'); ok("Garder les deux ajoute la version", (await q("etat.deck.length")) === 5 && (await ordre()).includes(`${iS}:leger`), (await ordre()).join());
  await glisser('.ver[data-fid="vpf"]', "#bande", "fin"); await q("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))"); ok("Échap annule le choix", (await q("etat.deck.length")) === 5 && (await n("#attente [data-res]")) === 0);
  /* réordonner */
  const avant = await ordre(); await glisser('#bande .it[data-i="0"]', '#bande .it[data-i="3"]', "fin"); const apres = await ordre();
  ok("réordonner en glissant", apres.join() === [...avant.slice(1, 4), avant[0], avant[4]].join(), apres.join());
  await q("document.querySelector('#bande .it[data-i=\"1\"]').focus()"); await nav.touche("ArrowLeft", "ArrowLeft", 37, 1); const k1 = await ordre();
  ok("réordonner au clavier (Alt + flèche)", k1[0] === apres[1] && k1[1] === apres[0], k1.join());
  await q("document.querySelector('#bande .it[data-i=\"4\"]').focus()"); await nav.touche("Delete", "Delete", 46); ok("enlever au clavier (Suppr)", (await q("etat.deck.length")) === 4);
  await clic('#bande .it[data-i="3"] .x2'); ok("enlever avec le ×", (await q("etat.deck.length")) === 3, (await ordre()).join());
  const iK = idx("cartes"); await clic(`[data-src="${iK}"]`); await q("document.querySelector('.ver[data-fid=\"vleger\"]').focus()"); await nav.touche("Enter", "Enter", 13); ok("Entrée sur une version l'ajoute (clavier)", (await ordre()).some(x => x === `${iK}:leger`), (await ordre()).join());
  /* formes */
  const aussi = await q("(()=>{const i=D.pages.findIndex(p=>p.type==='tableau'&&p.o.aussi);return i})()"); await clic(`[data-src="${aussi}"]`);
  const chips = await q("[...document.querySelectorAll('.chip')].map(c=>c.textContent+(c.classList.contains('aussi')?'*':''))");
  ok("la ligne aussi: met les formes prévues en premier (marquées)", chips[0] === "Telle quelle" && /\*$/.test(chips[1]) && !/\*$/.test(chips[2]), chips.join(" | "));
  await clic('.chip.aussi'); await attendre(500); ok("une autre forme est dessinée par programme", (await q("document.querySelector('.ver .mini[data-ok] svg')?1:0")) === 1);
  /* uniformiser : même page, avec et sans */
  const alt = async uni => q(`(()=>{etat.uni=${uni};rendre();return API.alertesDeck().map(a=>a.style+'/'+a.cadre+(a.garde?'/garde':''))})()`);
  const un = await alt(true), non = await alt(false); ok("uniformiser activé : cadre du style de base, corps du style choisi", un.every(s => /\/pf/.test(s) || /garde/.test(s) || /^pf/.test(s)), un.join(" "));
  ok("uniformiser désactivé : chaque page garde son cadre", non.some(s => !/\/pf/.test(s)), non.join(" "));
  await q("(()=>{etat.uni=true;rendre()})()");
  /* page blanche */
  await clic("#blanche"); await q("document.querySelector('#tp')?.focus()"); await q("(()=>{const t=document.querySelector('#tp');t.value='Les ventes par région';t.dispatchEvent(new Event('input',{bubbles:true}))})()");
  for (const t of ["Graphique des ventes", "Tableau des marges"]) { await clic("#ajcadre"); await q(`(()=>{const l=document.querySelectorAll('.cadre input');const t=l[l.length-1];t.value=${JSON.stringify(t)};t.dispatchEvent(new Event('input',{bubbles:true}))})()`); }
  await attendre(700); ok("page blanche : titre et cadres", (await q("etat.deck.at(-1).cad.length")) === 2 && (await q("etat.deck.at(-1).titre")) === "Les ventes par région");
  /* déplacer un cadre à la souris */
  const r0 = await q("(()=>{const c=document.querySelectorAll('.cd')[1].getBoundingClientRect();return[c.left+c.width/2,c.top+c.height/2]})()"), f0 = await q("etat.deck.at(-1).cad[1].fy+','+etat.deck.at(-1).cad[1].fx");
  await nav.souris("mousePressed", r0[0], r0[1]); await nav.souris("mouseMoved", r0[0] - 30, r0[1] + 25); await nav.souris("mouseMoved", r0[0] - 60, r0[1] + 50); await nav.souris("mouseReleased", r0[0] - 60, r0[1] + 50);
  const f1 = await q("etat.deck.at(-1).cad[1].fy+','+etat.deck.at(-1).cad[1].fx"); ok("poser et déplacer un cadre à la souris", f0 !== f1, `${f0} → ${f1}`);
  /* coller des cellules d'Excel dans un cadre */
  await clic("#toile .cd"); const TSV = "Région\t2025\t2026\r\nNord\t1 234,5\t1 410,2\r\nSud\t987,0\t1 012,8\r\nEst\t450,3\t512,9\r\n";
  await q(`(()=>{const dt=new DataTransfer();dt.setData("text/plain",${JSON.stringify(TSV)});document.body.dispatchEvent(new ClipboardEvent("paste",{clipboardData:dt,bubbles:true,cancelable:true}))})()`); await attendre(300);
  const cad = await q("etat.deck.at(-1).cad[0]"), graphe = await q("grapheDeTsv(etat.deck.at(-1).cad[0].tsv,'colonnes')");
  ok("coller des cellules d'Excel crée un graphique", cad.tsv === TSV.replace(/\r/g, "") || cad.tsv.includes("Nord"), "");
  ok("nombres à virgule, espaces de milliers lus comme des nombres", graphe.numerique && graphe.g.lignes.length === 3 && graphe.g.tetes.join() === "2025,2026", JSON.stringify(graphe.g.lignes[0]));
  const en = await q("(()=>{const g=grapheDeTsv('Mois\\tVentes\\nJan\\t$1,234.50\\nFév\\t$2 000,00\\nMar\\t12,5 %','colonnes');return g.g.lignes.map(l=>num(l[1])).join()})()"); ok("$ et format anglais lus", en === "1234.5,2000,12.5", en);
  await attendre(500); await nav.photo(join(DOS, "ui-page-blanche.png"));
  const iB = idx("blanche"); await clic(`[data-addp="${iB}"]`); ok("une page blanche du contenu (lignes cadre:) entre avec ses cadres", (await q("etat.deck.at(-1).cad.length")) === 2 && (await q("etat.deck.at(-1).cad[0].t")) === "Graphique des ventes par région", await q("etat.deck.at(-1).cad.map(c=>c.t).join(' | ')")); await clic('#bande .it:last-child .x2');
  /* notes */
  await clic('#bande .it[data-i="0"]'); await q("(()=>{const t=document.querySelector('#nt');t.value='Vérifier le chiffre de Québec avec le terrain';t.dispatchEvent(new Event('input',{bubbles:true}))})()");
  await q("document.querySelector('#copier').click()"); await attendre(400); const copie = await q("window.__copie");
  ok("Copier pour Claude : seulement les pages à compléter et leurs notes", /Vérifier le chiffre/.test(copie) && /Graphique des ventes/.test(copie) && copie.split("\n").length < 25 && !/Corriger le stock/.test(copie), `${copie.split("\n").length} lignes`);
  console.log(copie.split("\n").map(l => "   | " + l).join("\n"));
  /* titre corrigé */
  await q("(()=>{const i=D.pages.findIndex(p=>p.type==='chiffre');etat.src=i;etat.sel=-1;rendre()})()"); await q("(()=>{const t=document.querySelector('#txt');t.value=t.value.replace(/^(# chiffre \\| )([^|]*)/m,'$1Le service recule seulement à Québec');t.dispatchEvent(new Event('input',{bubbles:true}))})()"); await attendre(700);
  const cor = await q("corriges().map(x=>x.n+':'+x.avant+' → '+x.apres)"); ok("les titres corrigés sont gardés (avant, après)", cor.length >= 1 && /→/.test(cor[0]), cor[0]?.slice(0, 90));
  /* barres de défilement et débordement */
  const defil = await q("(()=>[...document.querySelectorAll('*')].filter(e=>{const s=getComputedStyle(e);return/auto|scroll/.test(s.overflowX+s.overflowY)&&(()=>{const b=k=>parseFloat(s[k])||0;return e.offsetWidth-e.clientWidth-b('borderLeftWidth')-b('borderRightWidth')>0||e.offsetHeight-e.clientHeight-b('borderTopWidth')-b('borderBottomWidth')>0})()}).map(e=>e.id||e.className))()");
  ok("aucune barre de défilement visible", defil.length === 0, defil.join());
  const deb = await q("({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight})"); ok("rien ne déborde de la fenêtre 1366 x 768", deb.x <= 0 && deb.y <= 0, JSON.stringify(deb));
  await q("(()=>{etat.sel=etat.deck.findIndex(e=>e.ref!=null);rendre()})()"); await attendre(600); await nav.photo(join(DOS, "ui-1366x768.png"));
  /* le deck : export de plusieurs styles, avec la page blanche et le graphique collé */
  ok("« Inclure mes notes » est coché au départ", await q("etat.trav===true&&$('trav').checked")); await q("(()=>{etat.uni=false;etat.trav=false;rendre()})()");
  const json = await q("jsonDeck()"); ok("mon-deck.json : ordre, style et forme de chaque page, style de base, notes", json.pages.length === 5 && json.style === "pf" && json.pages.every(p => p.style) && json.pages.some(p => p.notes) && json.pages.some(p => p.cadres), `${json.pages.length} pages, ${[...new Set(json.pages.map(p => p.style))].join("/")}`);
  ecrire(join(DOS, "mon-deck.json"), JSON.stringify(json, null, 1));
  const b64 = await q("(async()=>{const b=await exporter();const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)})()"); const PPTX = join(DOS, "Essai deck mélangé.pptx"); ecrire(PPTX, Buffer.from(b64, "base64"));
  /* notes : dedans par défaut, dehors si la case est décochée */
  await q("(()=>{etat.trav=true})()"); const b2 = await q("(async()=>{const b=await exporter();const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)})()"); const PPTX2 = join(DOS, "Essai version de travail.pptx"); ecrire(PPTX2, Buffer.from(b2, "base64")); await q("(()=>{etat.trav=false})()");
  const lireNotes = f => { const z = zip(lire(f)); return Object.keys(z).filter(k => /notesSlides\/notesSlide\d+\.xml$/.test(k)).map(k => z[k]().toString("utf8")).join(" "); };
  ok("notes absentes du PowerPoint quand la case est décochée", !/Vérifier le chiffre/.test(lireNotes(PPTX)));
  ok("notes dans le PowerPoint avec « Inclure mes notes »", /Vérifier le chiffre/.test(lireNotes(PPTX2)));
  const z = zip(lire(PPTX)), noms = Object.keys(z), diapos = noms.filter(k => /^ppt\/slides\/slide\d+\.xml$/.test(k)), graphiques = noms.filter(k => /^ppt\/charts\/chart\d+\.xml$/.test(k)), maitres = noms.filter(k => /^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(k));
  const chartXml = graphiques.map(k => z[k]().toString("utf8")).join(" ");
  ok("le .pptx a 5 diapos, des modèles de page par style et un vrai graphique avec les nombres collés", diapos.length === 5 && maitres.length >= 3 && /Nord/.test(chartXml) && /1410\.2|1410,2/.test(chartXml), `${diapos.length} diapos, ${maitres.length} modèles, ${graphiques.length} graphiques`);
  /* deck.mjs --deck : exporter sans ouvrir la page */
  const cli = lancerDeck(CONT, "--deck", join(DOS, "mon-deck.json"), "--sortie", join(DOS, "Essai en commande.pptx")); ok("deck.mjs --deck exporte sans ouvrir la page", cli.status === 0 && existe(join(DOS, "Essai en commande.pptx")) && /Aucun défaut/.test(cli.stdout), cli.stdout.split("\n").join(" | ").slice(0, 160));
  /* uniformiser : exporter les deux versions et comparer */
  await q("(()=>{etat.uni=true;rendre()})()"); const b3 = await q("(async()=>{const b=await exporter();const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)})()"); const PPTX3 = join(DOS, "Essai uniformisé.pptx"); ecrire(PPTX3, Buffer.from(b3, "base64"));
  const alertes = await q("API.alertesDeck()"); ok("aucun texte ne déborde (contrôle du moteur, 5 pages)", alertes.every(a => !a.al.length), JSON.stringify(alertes.filter(a => a.al.length).map(a => a.n + ":" + a.al.join(";"))).slice(0, 200));
  await q("(()=>{etat.uni=false;rendre()})()"); const al2 = await q("API.alertesDeck()"); ok("idem sans uniformiser", al2.every(a => !a.al.length), JSON.stringify(al2.filter(a => a.al.length).map(a => a.n + ":" + a.al.join(";"))).slice(0, 200));
  await q("(()=>{etat.uni=true;rendre()})()"); await attendre(300);
  /* toutes les pages x tous les styles x uniformiser : défauts de texte du moteur */
  const bal = await q("(()=>{const o=[];for(const b of STYLES){for(let i=0;i<D.pages.length;i++)for(const s of STYLES){const e={ref:i,st:s.id,fo:''};const p=pageDe(D,e),q=composerMixte(D,p,s,b,true,PAL().P);if(q.comp.al.length)o.push(b.id+'>'+s.id+' p'+(i+1)+' '+q.comp.al[0].slice(0,40))}}return o})()");
  ok("uniformiser, 29 pages x 5 styles x 5 styles de base : défauts de texte", bal.length === 0, `${bal.length} alertes (ex. ${bal.slice(0, 3).join(" ; ")})`);
  /* fermer et rouvrir */
  const avantFermer = { deck: await q("etat.deck.length"), note: await q("etat.deck[0].nt"), ordre: (await ordre()).join() }; await nav.fermer();
  nav = await lancer(PROFIL); await nav.ouvrir(PAGE);
  const rouvert = { deck: await q("etat.deck.length"), note: await q("etat.deck[0].nt"), ordre: (await ordre()).join(), cad: await q("etat.deck.at(-1).cad?.[0]?.tsv?.length||0") };
  ok("fermer et rouvrir : l'état est gardé (ordre, notes, cadres collés)", rouvert.deck === avantFermer.deck && rouvert.note === avantFermer.note && rouvert.ordre === avantFermer.ordre && rouvert.cad > 10, `${rouvert.deck} pages`);
  ok("fermer et rouvrir : le titre corrigé est encore là", (await q("corriges().length")) >= 1);
  await q("(()=>{etat.deck=[];etat.sel=-1;rendre()})()"); await q(`(()=>{chargerDeck(${JSON.stringify(json)})})()`); ok("recharger mon-deck.json remet le deck", (await q("etat.deck.length")) === 5 && (await q("etat.base")) === "pf");
  /* grand écran */
  await nav.taille(1920, 1080); await q("(()=>{rendre()})()"); await attendre(700); await nav.photo(join(DOS, "ui-1920x1080.png")); const d2 = await q("({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight})"); ok("rien ne déborde en 1920 x 1080", d2.x <= 0 && d2.y <= 0);
  ok("aucune erreur dans la console de la page", nav.erreurs.length === 0, nav.erreurs[0]);
} finally { await nav.fermer(); try { rmSync(PROFIL, { recursive: true, force: true }); } catch { } }
const rate = resultats.filter(r => !r[0]); console.log(`\n${resultats.length - rate.length} réussis, ${rate.length} échecs`);
if (arg.includes("--powerpoint")) { const r = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(ICI, "essais-powerpoint.ps1"), join(DOS, "Essai deck mélangé.pptx"), join(DOS, "images-powerpoint")], { encoding: "utf8" }); console.log(r.stdout, r.stderr); }
process.exitCode = rate.length ? 1 : 0;

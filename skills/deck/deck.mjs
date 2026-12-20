/* node deck.mjs contenu.txt [--style mbb|pf|leger|quali|affiche] [--logo nom|chemin|aucun] [--page 7] [--sans-pptx]
   node deck.mjs contenu.txt --deck mon-deck.json [--sortie fichier.pptx]   exporte le deck mélangé, sans ouvrir la page
   node deck.mjs --atelier --vers fichier.html   écrit l'atelier (sans --vers, il remplace celui du Hub : à éviter)
   node deck.mjs contenu.txt --ouvrir            ouvre dans Chrome la page Deck Factory déjà faite, sans rien redessiner
   Écrit à côté du contenu : le PowerPoint, la page Deck Factory (5 styles, mon deck, texte modifiable) et un court rapport.
   Sans défaut, la page s'ouvre seule dans Chrome (--sans-ouvrir pour l'éviter).
   Refuse de partir si un histoire.txt voisin n'a pas « statut: approuvé ». */
import { readFileSync as lire, writeFileSync as ecrire, existsSync as existe, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve, basename, extname, isAbsolute } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir, homedir } from "node:os";
import { spawn } from "node:child_process";

const ICI = dirname(fileURLToPath(import.meta.url)), HUB = join(homedir(), "OneDrive", "Documents", "Hub-presentations"), LOGOS = existe(join(HUB, "Logos")) ? join(HUB, "Logos") : join(ICI, "logos");
const arg = process.argv.slice(2), opt = n => { const i = arg.indexOf("--" + n); return i < 0 ? undefined : arg[i + 1]?.startsWith("--") || arg[i + 1] === undefined ? true : arg[i + 1]; };
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".gif": "image/gif" };
const uri = f => `data:${MIME[extname(f).toLowerCase()] || "image/png"};base64,${lire(f).toString("base64")}`;
const MARINE = { id: "marine", nom: "Marine", logo: null, P: { fonce: "#0b1f33", accent: "#2e5bff", accentT: "#2e5bff", barres: "#b9c3ce", panneau: "#edf1f6", texte: "#2e3a44", muted: "#6a7682", ligne: "#d5dbdf", clair: "#e6edf6", encre: "#11181f" } };
const page = depart => { const m = n => lire(join(ICI, "moteur", n), "utf8"); let t = m("app.html"); for (const [k, f] of [["PPTXGEN", "pptxgen.bundle.js"], ["MOTEUR", "moteur.js"], ["STYLES", "styles.js"], ["LOGO", "logo.js"], ["PPTX", "pptx.js"], ["MIXTE", "mixte.js"]]) t = t.split(`/*${k}*/`).join(m(f).replace(/<\/script/gi, "<\\/script")); return t.split("/*DEPART*/{}").join(JSON.stringify(depart).replace(/</g, "\\u003c")); };
const logosDossier = () => existe(LOGOS) ? readdirSync(LOGOS).filter(f => MIME[extname(f).toLowerCase()]) : [];
function trouverLogo(nom, dossier) {
  if (nom && /^aucun$/i.test(nom)) return null;
  if (nom) { for (const c of [nom, join(dossier, nom), join(LOGOS, nom)]) if (existe(c) && MIME[extname(c).toLowerCase()]) return resolve(c); const s = x => x.normalize("NFD").replace(/[^a-z0-9]/gi, "").toLowerCase(), f = logosDossier().find(f => s(basename(f, extname(f))) === s(nom)); if (f) return join(LOGOS, f); throw Error(`logo « ${nom} » introuvable dans ${LOGOS}`); }
  for (let d = dossier, i = 0; i < 3; i++, d = dirname(d)) for (const e of Object.keys(MIME)) if (existe(join(d, "logo" + e))) return join(d, "logo" + e);
  const pf = join(LOGOS, "PolyFinances.png"); return existe(pf) ? pf : null; }

/* navigateurs du poste : Chrome pour ouvrir la page, Edge ou Chrome pour dessiner */
const WIN = process.platform === "win32", MAC = process.platform === "darwin", PROG = [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA].filter(Boolean);
const cherche = (win, mac, linux) => (WIN ? PROG.map(d => join(d, win)) : MAC ? ["/Applications", join(homedir(), "Applications")].map(d => join(d, mac)) : linux).find(existe);
const chrome = () => cherche("Google/Chrome/Application/chrome.exe", "Google Chrome.app/Contents/MacOS/Google Chrome", ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/opt/google/chrome/chrome"]);
const edge = () => cherche("Microsoft/Edge/Application/msedge.exe", "Microsoft Edge.app/Contents/MacOS/Microsoft Edge", ["/usr/bin/microsoft-edge", "/usr/bin/chromium", "/usr/bin/chromium-browser"]);
function ouvrir(f) {
  if (opt("sans-ouvrir")) return "Page pas ouverte (--sans-ouvrir)";
  const c = chrome(), [prog, args] = MAC ? ["open", c ? ["-a", "Google Chrome", f] : [f]] : c ? [c, [pathToFileURL(f).href]] : [WIN ? "explorer.exe" : "xdg-open", [f]];
  spawn(prog, args, { detached: true, stdio: "ignore" }).on("error", () => {}).unref(); return c ? "Page ouverte dans Chrome" : "Chrome introuvable, page ouverte dans le navigateur par défaut"; }

/* Edge sans fenêtre, piloté directement */
async function navigateur(fichier) {
  const dos = mkdtempSync(join(tmpdir(), "deck-")), exe = edge() || chrome(); if (!exe) throw Error("Il faut Edge ou Chrome sur ce poste pour dessiner les pages.");
  const pr = spawn(exe, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dos}`, "--no-first-run", "--disable-extensions", "--hide-scrollbars", "about:blank"], { stdio: "ignore" }), port = join(dos, "DevToolsActivePort");
  for (let i = 0; i < 200 && !existe(port); i++) await new Promise(r => setTimeout(r, 50)); await new Promise(r => setTimeout(r, 100));
  const p = lire(port, "utf8").split("\n")[0], cible = (await (await fetch(`http://127.0.0.1:${p}/json/list`)).json()).find(t => t.type === "page"), ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const att = new Map(), ev = []; ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { const a = att.get(d.id); att.delete(d.id); d.error ? a[1](Error(d.error.message)) : a[0](d.result); } else ev.forEach(f => f(d)); };
  const dire = (method, params = {}) => new Promise((r, j) => { att.set(++id, [r, j]); ws.send(JSON.stringify({ id, method, params })); });
  await dire("Page.enable"); await dire("Runtime.enable"); const pret = new Promise(r => ev.push(d => d.method === "Page.loadEventFired" && r())); await dire("Page.navigate", { url: pathToFileURL(fichier).href }); await pret;
  const faire = async (f, ...a) => { const r = await dire("Runtime.evaluate", { expression: `(${f})(${a.map(x => JSON.stringify(x)).join(",")})`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return { faire, taille: (w, h) => dire("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }), photo: async f => ecrire(f, Buffer.from((await dire("Page.captureScreenshot", { format: "png" })).data, "base64")), fermer: async () => { await dire("Browser.close").catch(() => { }); await new Promise(r => { pr.on("exit", r); setTimeout(r, 3000); }); for (let i = 0; i < 5; i++) try { rmSync(dos, { recursive: true, force: true }); break; } catch { await new Promise(r => setTimeout(r, 300)); } } }; }

if (opt("ouvrir")) {
  const dos = dirname(resolve(arg.find(a => !a.startsWith("--")) || opt("ouvrir"))), p = existe(dos) ? readdirSync(dos).filter(f => f.endsWith(" - Deck Factory.html")).map(f => join(dos, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] : null;
  if (p) console.log(ouvrir(p) + " : " + p); else console.error("Aucune page Deck Factory dans " + dos + ". Lancer d'abord deck.mjs sans --ouvrir."); process.exit(p ? 0 : 1); }

const tmp = mkdtempSync(join(tmpdir(), "deck-page-")), vide = join(tmp, "moteur.html"); ecrire(vide, page({}));
const nav = await navigateur(vide);
try {
  if (opt("atelier")) {
    const txt = lire(join(ICI, "exemple.txt"), "utf8"), noms = logosDossier().sort((a, b) => /^poly/i.test(b) - /^poly/i.test(a)), r = await nav.faire("o=>API.preparer(o)", { txt, logos: noms.map((f, i) => ({ id: "g" + i, nom: basename(f, extname(f)), src: uri(join(LOGOS, f)) })) });
    const s = typeof opt("vers") === "string" ? resolve(opt("vers")) : join(existe(HUB) ? HUB : process.cwd(), existe(HUB) ? "Atelier de decks.html" : "Deck Factory.html"); ecrire(s, page({ cle: "atelier", nom: "contenu.txt", txt: r.txt, style: "leger", pal: Object.keys(r.palettes)[0], palettes: { ...r.palettes, marine: MARINE } })); console.log(s, r.alertes.join(" ; "));
  } else {
    const jd = typeof opt("deck") === "string" ? resolve(opt("deck")) : null, jdeck = jd ? JSON.parse(lire(jd, "utf8")) : null;
    const src = resolve(arg.find((a, i) => !a.startsWith("--") && !["--style", "--logo", "--page", "--deck", "--sortie", "--vers"].includes(arg[i - 1])) || (jd ? join(dirname(jd), jdeck.contenu || "contenu.txt") : "")), dos = dirname(src);
    const hist = join(dos, "histoire.txt"); if (existe(hist)) { const s = lire(hist, "utf8").match(/^\ufeff?\s*statut\s*:\s*(.+)$/mi)?.[1]?.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase(); if (s !== "approuve") { console.error(`Je ne dessine pas ce deck : l'histoire n'est pas approuvée (statut: ${s || "absent"}). Ouvrir ${hist}, la faire relire, puis écrire « statut: approuvé » en haut du fichier.`); process.exitCode = 1; throw Object.assign(Error("histoire non approuvée"), { arret: true }); } }
    /* le deck enregistré par la personne contient son texte : on prend le plus récent des deux */
    const texteDeck = jdeck?.texte != null && (!existe(src) || statSync(jd).mtimeMs >= statSync(src).mtimeMs); if (jdeck?.texte != null && !texteDeck) console.log("Texte pris dans contenu.txt, plus récent que le deck enregistré.");
    const brut = texteDeck ? jdeck.texte : lire(src, "utf8"), meta = k => brut.match(new RegExp(`^${k}\\s*:\\s*(.+)$`, "mi"))?.[1].trim();
    const chemin = f => isAbsolute(f) ? f : join(dos, f), excel = {}, images = {}; for (const m of brut.matchAll(/^@ ([^!\n]+)!/gm)) { const f = m[1].trim(); if (existe(chemin(f))) excel[f] = lire(chemin(f)).toString("base64"); } for (const m of brut.matchAll(/^fichier\s*:\s*(.+)$/gmi)) { const f = m[1].trim(); if (existe(chemin(f))) images[f] = uri(chemin(f)); }
    for (const [k, v] of Object.entries(jdeck?.images || {})) if (!images[k] && v?.src) images[k] = v.src;
    const logo = trouverLogo(typeof opt("logo") === "string" ? opt("logo") : meta("logo"), dos), pf = join(LOGOS, "PolyFinances.png"), logos = []; if (logo) logos.push({ id: "logo", nom: /^logo$/i.test(basename(logo, extname(logo))) ? "Client" : basename(logo, extname(logo)), src: uri(logo) }); if (existe(pf) && logo !== pf) logos.push({ id: "pf", nom: "PolyFinances", src: uri(pf) });
    const r = await nav.faire("o=>API.preparer(o)", { txt: brut, excel, images, logos, palettes: logo ? {} : { marine: MARINE }, pal: logo ? "logo" : "marine" });
    if (jdeck) { const f = typeof opt("sortie") === "string" ? resolve(opt("sortie")) : join(dos, `${r.titre} (mélangé).pptx`); ecrire(f, Buffer.from(await nav.faire("j=>API.exporterDeck(j)", jdeck), "base64")); const al = (await nav.faire("()=>API.alertesDeck()")).filter(q => q.al.length); console.log(`${jdeck.pages.length} pages, styles ${[...new Set(jdeck.pages.map(q => q.style))].join(", ")}\nPowerPoint : ${f}\n${al.length ? "À corriger :\n" + al.map(q => `- p${q.n} : ${q.al.join(" ; ")}`).join("\n") : "Aucun défaut détecté"}`); throw Object.assign(Error("fini"), { arret: true }); }
    const STY = ["mbb", "pf", "leger", "quali", "affiche"], sans = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), st = STY.find(s => s === sans(String(opt("style") || r.style || "mbb")).replace(/^mck$/, "mbb")) || "mbb", rap = await nav.faire("s=>API.rapport(s)", st), sortie = []; let fabrique = null;
    const libre = (b, e) => { for (let i = 1; ; i++) { const f = join(dos, b + (i > 1 ? ` v${i}` : "") + e); if (!existe(f)) return f; } };
    if (!opt("sans-pptx") && !opt("page")) { const f = libre(`${r.titre} (${{ mbb: "MBB", pf: "PolyFinances", leger: "Léger", quali: "Qualitatif", affiche: "Affiche" }[st]})`, ".pptx"); ecrire(f, Buffer.from(await nav.faire("s=>API.pptx(s)", st), "base64")); sortie.push("PowerPoint : " + f); }
    if (!opt("page")) { const f = join(dos, `${r.titre} - Deck Factory.html`), mj = join(dos, "mon-deck.json"); ecrire(f, page({ cle: r.titre, nom: basename(src), deck: existe(mj) ? JSON.parse(lire(mj, "utf8")) : undefined, txt: r.txt, style: st, pal: logo ? "logo" : "marine", palettes: { ...r.palettes, marine: MARINE }, images: r.images })); sortie.push("Deck Factory : " + f); fabrique = f; }
    await nav.taille(1600, 900); const [w, h] = await nav.faire("(s,p)=>API.planche(s,p)", st, opt("page") ? +opt("page") : 0); await nav.taille(w, h); await new Promise(q => setTimeout(q, 350)); const ph = join(tmpdir(), `deck-${opt("page") ? "page" + opt("page") : "planche"}-${st}.png`); await nav.photo(ph); sortie.push("Image : " + ph);
    const defauts = [...new Set(r.alertes.filter(a => !a.startsWith("p")).concat(rap.al))];
    console.log([`${r.pages} pages, style ${st}`, ...sortie, rap.notes.length ? `Détails passés en notes : p. ${rap.notes.join(", ")}` : "", defauts.length ? "À corriger :\n" + defauts.map(a => "- " + a).join("\n") : "Aucun défaut détecté", !fabrique ? "" : defauts.length ? "Page pas ouverte : corriger et relancer, ou --ouvrir pour l'ouvrir telle quelle" : ouvrir(fabrique)].filter(Boolean).join("\n"));
  }
} catch (e) { if (!e.arret) throw e; } finally { await nav.fermer(); rmSync(tmp, { recursive: true, force: true }); }

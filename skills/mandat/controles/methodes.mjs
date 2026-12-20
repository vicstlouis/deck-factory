/* node methodes.mjs                                  liste les types et les besoins
   node methodes.mjs "logiciel,processus"             donne les titres des fiches de ces besoins, plus celles qui valent toujours
   node methodes.mjs "logiciel" grille,demarche       donne ces fiches au complet
   node methodes.mjs GRI1,PLA2                        donne ces fiches au complet, par numéro
   Lit methodes.json, et mes-methodes.json à côté s'il existe (ajouts de la personne, jamais remplacés par une mise à jour). */
import { readFileSync as lire, existsSync as existe } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const D = join(dirname(fileURLToPath(import.meta.url)), ".."), net = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const M = ["methodes.json", "mes-methodes.json"].map(f => join(D, f)).filter(existe).flatMap(f => JSON.parse(lire(f, "utf8")).methodes);
const [quoi, types] = process.argv.slice(2), liste = t => String(t || "").split(",").map(net).filter(Boolean), compte = L => Object.entries(L.reduce((a, x) => (a[x] = (a[x] || 0) + 1, a), {})).map(([k, n]) => `${k} (${n})`).join(", ");
if (!quoi) { console.log(`Types : ${compte(M.map(m => m.type))}\nBesoins : ${compte(M.flatMap(m => m.besoins))}`); process.exit(0); }

const complet = m => `${m.id} · ${m.type} · ${m.nom}\n${m.contenu.map(x => "   - " + x).join("\n")}${m.attention ? `\n   Attention : ${m.attention}` : ""}`;
const Q = liste(quoi), parNumero = M.filter(m => Q.includes(net(m.id)));
if (parNumero.length) { console.log(parNumero.map(complet).join("\n")); process.exit(0); }

const inconnus = Q.filter(b => !M.some(m => m.besoins.some(x => net(x).includes(b)))); if (inconnus.length) console.log(`Besoin inconnu : ${inconnus.join(", ")}. Lancer sans argument pour la liste.`);
const V = liste(types), T = M.filter(m => !V.length || V.some(v => net(m.type).startsWith(v.replace(/s$/, ""))));
const propres = T.filter(m => Q.some(b => m.besoins.some(x => net(x) !== "toujours" && net(x).includes(b)))), generales = T.filter(m => !propres.includes(m) && m.besoins.some(x => net(x) === "toujours"));
const choix = [...propres, ...generales];
if (!choix.length) console.log("Aucune fiche. Lancer sans argument pour la liste des types et des besoins.");
else console.log(V.length ? choix.map(complet).join("\n") : choix.map(m => `${m.id} · ${m.type} · ${m.nom}`).join("\n") + "\nPour en lire une au complet : methodes.mjs <numéro,numéro>");

/* node constats.mjs                               liste les besoins et les secteurs
   node constats.mjs "logiciel,processus" [OBNL]   donne les constats de ces besoins, plus ceux qui valent toujours
   Lit constats.json, et mes-constats.json à côté s'il existe (ajouts de la personne, jamais remplacés par une mise à jour). */
import { readFileSync as lire, existsSync as existe } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const D = join(dirname(fileURLToPath(import.meta.url)), ".."), net = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const C = ["constats.json", "mes-constats.json"].map(f => join(D, f)).filter(existe).flatMap(f => JSON.parse(lire(f, "utf8")).constats);
const [besoins, secteur] = process.argv.slice(2), compte = L => Object.entries(L.reduce((a, x) => (a[x] = (a[x] || 0) + 1, a), {})).map(([k, n]) => `${k} (${n})`).join(", ");
if (!besoins) { console.log(`Besoins : ${compte(C.map(c => c.besoin))}\nSecteurs : ${compte(C.flatMap(c => c.secteurs))}`); process.exit(0); }

const B = besoins.split(",").map(net).filter(Boolean), s = secteur ? net(secteur) : null, va = c => !s || c.secteurs.some(x => net(x) === "tous" || net(x) === s);
const inconnus = B.filter(b => !C.some(c => net(c.besoin).includes(b))); if (inconnus.length) console.log(`Besoin inconnu : ${inconnus.join(", ")}. Lancer sans argument pour la liste.`);
const dit = c => `${c.id} · ${c.constat}\n   À tester : ${c.tester}${c.piege ? `\n   Piège : ${c.piege}` : ""}`;
const choix = C.filter(c => net(c.besoin) !== "toujours" && B.some(b => net(c.besoin).includes(b)));
console.log([...choix.filter(va), ...C.filter(c => net(c.besoin) === "toujours")].map(dit).join("\n"));
const autres = choix.filter(c => !va(c)); if (autres.length) console.log(`\nAutres secteurs, même besoin :\n${autres.map(dit).join("\n")}`);

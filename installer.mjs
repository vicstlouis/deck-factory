/* Installe /mandat et /deck dans Claude Code : node installer.mjs [--vers "<dossier .claude>"] [--sans-essai]
   Un skill du même nom qui ne vient pas d'ici est mis de côté, jamais effacé.
   Les ajouts de la personne (ma-voix.md, mes-constats.json, mes-methodes.json, fiches de domaine, logos) sont gardés. */
import { readFileSync as lire, writeFileSync as ecrire, existsSync as existe, mkdirSync, mkdtempSync, readdirSync, copyFileSync, cpSync, rmSync, lstatSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir, tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

const ICI = dirname(fileURLToPath(import.meta.url)), arg = process.argv.slice(2), iv = arg.indexOf("--vers");
const CLAUDE = iv >= 0 ? arg[iv + 1] : join(homedir(), ".claude"), VERSION = lire(join(ICI, "VERSION"), "utf8").trim(), MARQUE = ".deck-factory.json";
if (+process.versions.node.split(".")[0] < 22) { console.error("Il faut Node 22 ou plus. Installe la version LTS depuis https://nodejs.org puis relance."); process.exit(1); }

const liste = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? liste(join(d, f)) : [join(d, f)]);
const pasInstalle = /(^|[\\/])(tests\.mjs|essais\.mjs|essais-powerpoint\.ps1)$/;
const dansPath = () => { const r = spawnSync("node", ["-p", "process.versions.node"], { encoding: "utf8" }); return r.status === 0 && +r.stdout.split(".")[0] >= 22; };
const NODE = dansPath() ? "node" : `"${process.execPath.replace(/\\/g, "/")}"`;

for (const nom of ["mandat", "deck"]) {
  const src = join(ICI, "skills", nom), but = join(CLAUDE, "skills", nom); let note = "installé";
  if (existe(but)) {
    if (lstatSync(but).isSymbolicLink()) { console.error(`${but} est un lien vers un autre dossier. L'enlever d'abord, rien n'a été changé pour /${nom}.`); process.exitCode = 1; continue; }
    const m = join(but, MARQUE);
    if (existe(m)) { for (const f of JSON.parse(lire(m, "utf8")).fichiers) rmSync(join(but, f), { force: true }); note = "mis à jour"; }
    else {
      const s = join(CLAUDE, "skills-sauvegarde", `${nom}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-")}`);
      cpSync(but, s, { recursive: true }); rmSync(but, { recursive: true }); note = `installé, l'ancien /${nom} est gardé dans ${s}`;
    }
  }
  const fichiers = [];
  for (const f of liste(src)) {
    const r = relative(src, f), c = join(but, r); if (pasInstalle.test(f)) continue; mkdirSync(dirname(c), { recursive: true });
    /* Node absent du PATH : les fiches reçoivent son adresse complète */
    if (r.endsWith(".md")) ecrire(c, lire(f, "utf8").replace(/(^|`)node (?="\$\{CLAUDE_SKILL_DIR\})/gm, `$1${NODE} `)); else copyFileSync(f, c);
    fichiers.push(r);
  }
  ecrire(join(but, MARQUE), JSON.stringify({ version: VERSION, fichiers }, null, 1)); console.log(`/${nom} : ${note}`);
}

if (!arg.includes("--sans-essai") && !process.exitCode) {
  const t = mkdtempSync(join(tmpdir(), "deck-essai-")); copyFileSync(join(ICI, "skills", "deck", "exemple.txt"), join(t, "contenu.txt"));
  const r = spawnSync(process.execPath, [join(CLAUDE, "skills", "deck", "deck.mjs"), join(t, "contenu.txt"), "--sans-ouvrir"], { encoding: "utf8", timeout: 120000 }); rmSync(t, { recursive: true, force: true });
  if (r.status === 0 && /PowerPoint :/.test(r.stdout)) console.log("Essai d'un PowerPoint de 29 pages : réussi");
  else { console.error("L'essai d'un PowerPoint n'a pas marché. Il faut Chrome ou Edge sur l'ordinateur.\n" + (r.stderr || r.stdout || "").trim().split("\n").slice(-4).join("\n")); process.exitCode = 1; }
}
console.log(process.exitCode ? "\nInstallation à finir, voir le message plus haut." : "\nC'est prêt. Ferme et rouvre Claude Code, puis écris /mandat ou /deck.");

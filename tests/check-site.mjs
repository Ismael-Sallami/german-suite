// Comprueba el sitio: sintaxis, enlaces a archivos, y que no se cuele ningún dato personal ni secreto.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), ".."), errors = [];
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter((f) => f && existsSync(join(ROOT, f)));

const html = readFileSync(join(ROOT, "site/index.html"), "utf8");
for (const [, ref] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) if (!/^(https?:|data:)/.test(ref) && !existsSync(join(ROOT, "site", ref))) errors.push(`index.html apunta a ${ref}, que no existe`);
for (const f of readdirSync(join(ROOT, "site/js"))) {
  execFileSync(process.execPath, ["--check", join(ROOT, "site/js", f)]);
  for (const [, ref] of readFileSync(join(ROOT, "site/js", f), "utf8").matchAll(/from "(\.[^"]+)"/g)) if (!existsSync(join(ROOT, "site/js", ref))) errors.push(`${f} importa ${ref}, que no existe`);
}

const RULES = [
  ["correo electrónico", /[\w.+-]+@(?!post\.example\b)[\w-]+\.[a-z]{2,}/i], ["ruta local", /\/home\/(?!runner)[\w-]+|C:\\Users/i],
  ["DNI o NIE", /\b(?:\d{8}|[XYZ]\d{7})-?[A-HJ-NP-TV-Z]\b/], ["IBAN", /\b[A-Z]{2}\d{2}(?: ?\d{4}){4,}/], ["teléfono español", /(?:\+34 ?|\b)[67]\d{2}[ .-]?\d{3}[ .-]?\d{3}\b/],
  ["token", /\b(?:gh[pousr]_\w{20,}|github_pat_\w+|sk-[\w-]{20,}|AIza[\w-]{30,}|xox[bp]-\w+|\d{9,10}:AA[\w-]{30,})/], ["clave privada", /BEGIN [A-Z ]*PRIVATE KEY/],
];
for (const f of files) {
  if (/\.(mp3|png|jpg|webp|ico|woff2)$/.test(f) || f === relative(ROOT, fileURLToPath(import.meta.url)) || f === "server/audio-manifest.json") continue;
  const s = readFileSync(join(ROOT, f), "utf8");
  for (const [name, re] of RULES) { const m = s.match(re); if (m) errors.push(`${f}: posible ${name} en la línea ${s.slice(0, m.index).split("\n").length}`); }
}
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`Sitio correcto: ${files.length} archivos revisados`);

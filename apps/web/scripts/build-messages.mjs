// Merges messages/<locale>/*.json into src/i18n/generated/<locale>.json (one namespace per file name)
// and fails if es and en do not have exactly the same keys (D13).
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
const root = new URL("../messages/", import.meta.url).pathname;
const out = new URL("../src/i18n/generated/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const flat = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, `${p}${k}.`) : [`${p}${k}`]));
const merged = {};
for (const loc of ["es", "en"]) {
  const dir = join(root, loc);
  merged[loc] = {};
  if (existsSync(dir)) for (const f of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) merged[loc][basename(f, ".json")] = JSON.parse(readFileSync(join(dir, f), "utf8"));
}
const k = (l) => new Set(flat(merged[l]));
const es = k("es"), en = k("en");
const missing = [...es].filter((x) => !en.has(x)).map((x) => `en missing: ${x}`).concat([...en].filter((x) => !es.has(x)).map((x) => `es missing: ${x}`));
for (const loc of ["es", "en"]) writeFileSync(join(out, `${loc}.json`), JSON.stringify(merged[loc], null, 1));
if (missing.length) { console.error(missing.join("\n")); process.exit(process.argv.includes("--soft") ? 0 : 1); }
console.log(`messages ok: ${es.size} keys in es and en`);

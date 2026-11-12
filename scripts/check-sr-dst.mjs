/**
 * CI: v0.97 hour-strip screen-reader summary names each peak hour with its own offset on DST days
 * (real API frames); normal days byte-identical. REAL lib/hours.mjs + REAL rendered strip.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fails = [];
const assert = (c, msg) => { n++; if (!c) fails.push(msg); };
const eq = (a, b, msg) => assert(a === b, `${msg}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
const { buildBarModel, listHourStarts } = await import(pathToFileURL(path.join(root, "lib/hours.mjs")).href);
const FX = JSON.parse(fs.readFileSync(path.join(root, "scripts/fixtures/dst-frames.json"), "utf8"));
assert(/magneto-api@1f2a274 app\/energy_hours\.py list_hour_starts/.test(FX._source || ""), "fixture provenance: real API code");
const WH = {
  "2026-10-25": [90, 900, 800, 40, 35, 30, 80, 150, 0, 700, 1240, 420, 260],
  "2027-03-28": [900, 60, 55, 40, 35, 30, 80, 150, 0, 700, 1240, 420, 260],
  "2026-10-15": [90, 60, 55, 40, 35, 30, 80, 150, 0, 700, 1240, 420, 260],
};
const body = (day) => ({ tz: "Europe/Lisbon", today: { day, buckets: WH[day].map((wh, i) => ({ start: FX.frames[day][i], kwh: Math.round(wh / 100) / 10, wh, partial: wh === 0, in_progress: i === 12 })) } });
const WANT = {
  "2026-10-25": {
    aria: "Today by hour, max 1.5 kWh, peaks 09:00 (+00:00) 1.24 kWh, 01:00 (+01:00) 900 Wh, 01:00 (+00:00) 800 Wh",
    alt: "Top hours: 09:00 (+00:00) 1.24 kWh; 01:00 (+01:00) 900 Wh; 01:00 (+00:00) 800 Wh.",
  },
  "2027-03-28": {
    aria: "Today by hour, max 1.5 kWh, peaks 11:00 (+01:00) 1.24 kWh, 00:00 (+00:00) 900 Wh, 10:00 (+01:00) 700 Wh",
    alt: "Top hours: 11:00 (+01:00) 1.24 kWh; 00:00 (+00:00) 900 Wh; 10:00 (+01:00) 700 Wh.",
  },
  // normal day: byte-identical to v0.96 (the literal pre-change strings)
  "2026-10-15": {
    aria: "Today by hour, max 1.5 kWh, peaks 10:00 1.24 kWh, 09:00 700 Wh, 11:00 420 Wh",
    alt: "Top hours: 10:00 1.24 kWh; 09:00 700 Wh; 11:00 420 Wh.",
  },
};
const models = {};
for (const day of Object.keys(WANT)) {
  eq(JSON.stringify(listHourStarts(day, "Europe/Lisbon")), JSON.stringify(FX.frames[day]), `${day}: client frame === API frame`);
  const m = buildBarModel(body(day));
  models[day] = m;
  assert(m && m.ok, `${day}: model ok`);
  eq(m.ariaLabel, WANT[day].aria, `${day}: aria exact`);
  eq(m.textAlt, WANT[day].alt, `${day}: textAlt exact`);
}
// every named peak carries its own bar's offset on DST days
for (const day of ["2026-10-25", "2027-03-28"]) {
  const named = [...String(models[day].ariaLabel).matchAll(/(\d{2}):00 \(([+-]\d{2}:\d{2})\) /g)].map((x) => `${x[1]}${x[2]}`);
  eq(named.length, 3, `${day}: all 3 peaks named with offset`);
  const top = [...models[day].bars].filter((b) => b.kwh > 0).sort((a, b) => b.kwh - a.kwh).slice(0, 3).map((b) => `${b.start.slice(11, 13)}${b.start.slice(-6)}`);
  eq(JSON.stringify(named), JSON.stringify(top), `${day}: each peak offset === its bar start offset`);
}
assert(models["2026-10-25"].ariaLabel.includes("01:00 (+01:00) 900 Wh") && models["2026-10-25"].ariaLabel.includes("01:00 (+00:00) 800 Wh"), "fall-back: the two 01:00 hours are told apart");
// normal day: no offset anywhere (aria, textAlt, tooltips)
const nm = models["2026-10-15"];
assert(!/\(\+|\(-/.test(nm.ariaLabel + nm.textAlt + nm.bars.map((b) => b.tooltip).join("|")), "normal day: no offset anywhere");

// REAL component: group aria-label and sr-only <p> carry exactly the model strings
const ts = (await import("typescript")).default;
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-sr-"));
const dec = (v) => v.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
try {
  const src = read("app/energy-hours-strip.tsx").replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href)}`);
  const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  const f = path.join(tmp, "strip.mjs");
  fs.writeFileSync(f, out);
  const Strip = (await import(pathToFileURL(f).href)).default;
  for (const day of Object.keys(WANT)) {
    const html = renderToStaticMarkup(React.createElement(Strip, { hours: { ok: true, data: body(day) } }));
    const g = html.match(/^<div class="energy-hours"[^>]*role="group" aria-label="([^"]*)"/);
    eq(g && dec(g[1]), WANT[day].aria, `${day}: rendered group aria-label`);
    const p = [...html.matchAll(/<p style="[^"]*">([^<]*)<\/p>/g)].map((m) => dec(m[1])).pop();
    eq(p, WANT[day].alt, `${day}: rendered sr-only text`);
  }
} catch (e) {
  assert(false, `render failed: ${e && e.message}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
const page = read("app/page.tsx");
assert(page.includes('title: "Magneto — v0.16.0"') && page.includes("Magneto — v0.16.0") && page.includes("web v0.16.0)"), "titles v1.55");
eq(JSON.parse(read("package.json")).version, "0.16.0", "package unchanged");
assert(!/setTimeout|setInterval/.test(strip(read("lib/hours.mjs"))), "no timers in hours lib");

if (fails.length) {
  for (const f of fails) console.error("FAIL", f);
  console.error(`check-sr-dst: ${fails.length} of ${n} asserts FAILED`);
  process.exit(1);
}
console.log(`check-sr-dst: ${n} asserts OK`);

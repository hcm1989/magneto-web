/**
 * CI: v1.04 screen-reader axis on the hourly energy bars. The visible "00 06 12 18" row is
 * aria-hidden; the group gets aria-describedby → one aria-hidden sr-only sentence (read once).
 * Per-bar labels, list/listitem, group label (v0.97) and textAlt stay byte-identical to the
 * v1.03 golden (scripts/fixtures/sr-axis-golden.json, recorded at 72c34dc with GEN=1).
 * REAL lib/hours.mjs + REAL rendered strip. Named FAIL lines, never a crash.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fails = [];
const assert = (c, msg) => { n++; if (!c) fails.push(msg); };
const eq = (a, b, msg) => assert(a === b, `${msg}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const H = await import(pathToFileURL(path.join(root, "lib/hours.mjs")).href);
const FX = JSON.parse(read("scripts/fixtures/dst-frames.json"));
const DAYS = ["2026-10-15", "2026-10-25", "2027-03-28", "2026-03-29"];
const frameOf = (day) => (FX.frames[day] || H.listHourStarts(day, "Europe/Lisbon"));
const body = (day) => ({ tz: "Europe/Lisbon", today: { day, buckets: frameOf(day).slice(0, 13).map((s, i) => ({ start: s, kwh: [0.1, 0.9, 0.8, 0.0, 0.3, 0.2, 0.1, 0.2, 0, 0.7, 1.2, 0.4, 0.3][i], wh: [90, 900, 800, 40, 300, 200, 80, 150, 0, 700, 1240, 420, 260][i], partial: i === 8, in_progress: i === 12 })) } });
const WANT = {
  "2026-10-15": "Hour marks 00, 06, 12 and 18; 24 bars, one per hour from 00:00.",
  "2026-10-25": "Hour marks 00, 06, 12 and 18; 25 bars, 01:00 twice (+01:00, then +00:00).",
  "2027-03-28": "Hour marks 00, 06, 12 and 18; 23 bars, 01:00 skipped (clocks forward).",
  "2026-03-29": "Hour marks 00, 06, 12 and 18; 23 bars, 01:00 skipped (clocks forward).",
  error: "Hour marks 00, 06, 12 and 18.",
};
const dec = (v) => v.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

// --- REAL component render ---
const ts = (await import("typescript")).default;
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-axis-"));
const html = {};
try {
  const src = read("app/energy-hours-strip.tsx").replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href)}`);
  const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  const f = path.join(tmp, "strip.mjs");
  fs.writeFileSync(f, out);
  const Strip = (await import(pathToFileURL(f).href)).default;
  for (const day of DAYS) html[day] = renderToStaticMarkup(React.createElement(Strip, { hours: { ok: true, data: body(day) } }));
} catch (e) {
  assert(false, `render failed: ${e && e.message}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
/** What a screen reader gets, minus the v1.04 additions — must equal the v1.03 golden. */
function a11yCore(h) {
  if (!h) return null;
  const g = h.match(/^<div class="energy-hours"[^>]*role="group" aria-label="([^"]*)"/);
  return {
    group: g ? dec(g[1]) : null,
    lists: (h.match(/role="list"/g) || []).length,
    items: [...h.matchAll(/<div role="listitem" title="([^"]*)"( aria-label="[^"]*")? data-state="([^"]*)"/g)].map((m) => [dec(m[1]), m[2] ? "ARIA-LABEL-PRESENT" : dec(m[1]), m[3]]), // v1.11: name = title (no aria-label)
    axisPct: [...h.matchAll(/data-axis-label="(\d\d)" data-axis-pct="([^"]*)"/g)].map((m) => `${m[1]}@${m[2]}`),
    textAlt: [...h.matchAll(/<p style="[^"]*">([^<]*)<\/p>/g)].map((m) => dec(m[1])).pop() || null,
  };
}
if (process.env.GEN === "1") {
  const g = {};
  for (const day of DAYS) g[day] = a11yCore(html[day]);
  process.stdout.write(JSON.stringify(g, null, 1) + "\n");
  process.exit(0);
}
const GOLD = JSON.parse(read("scripts/fixtures/sr-axis-golden.json") || "{}");

// T1 — axisDesc exact (normal / 25 h / 23 h ×2 / error)
for (const day of DAYS) eq(H.buildBarModel(body(day)).axisDesc, WANT[day], `T1 ${day}: axisDesc`);
eq(H.buildBarModel(null, { message: "hours unavailable" }).axisDesc, WANT.error, "T1 error model: axisDesc");

// T2 — skipped / repeated hour derived from the frame (not hard-coded 01:00)
const fr24 = H.listHourStarts("2026-10-15", "Europe/Lisbon");
const no02 = fr24.filter((s) => !s.includes("T02:")).map((s) => s.replace("+01:00", "+00:00"));
const dup03 = [...fr24.slice(0, 4), fr24[3].replace("+01:00", "+00:00"), ...fr24.slice(4).map((s) => s.replace("+01:00", "+00:00"))];
eq(typeof H.axisDescFor === "function" ? H.axisDescFor(no02) : null, "Hour marks 00, 06, 12 and 18; 23 bars, 02:00 skipped (clocks forward).", "T2 synthetic 23 h frame without 02:00");
eq(typeof H.axisDescFor === "function" ? H.axisDescFor(dup03) : null, "Hour marks 00, 06, 12 and 18; 25 bars, 03:00 twice (+01:00, then +00:00).", "T2 synthetic 25 h frame with 03:00 twice");

// T3 — markup: axis aria-hidden, group aria-describedby → aria-hidden sr-only description
for (const day of DAYS) {
  const h = html[day] || "";
  assert(/^<div class="energy-hours"[^>]*role="group" aria-label="[^"]*" aria-describedby="energy-hours-axis-desc"/.test(h), `T3 ${day}: group aria-describedby`);
  assert(/<div style="[^"]*" aria-hidden="true"><span data-axis-label="00"/.test(h), `T3 ${day}: visible axis row aria-hidden`);
  const d = h.match(/<span id="energy-hours-axis-desc" aria-hidden="true" style="([^"]*)" data-axis-desc="1">([^<]*)<\/span>/);
  assert(!!d && /clip:rect\(0,0,0,0\)/.test(d[1]) && dec(d[2]) === WANT[day], `T3 ${day}: description is aria-hidden sr-only with the axisDesc text`);
}

// T4 — byte-identical to v1.03 (per-bar title/aria-label, list/listitem, group label, textAlt, axis pct) + description present
for (const day of DAYS) {
  const c = a11yCore(html[day]);
  eq(JSON.stringify(c), JSON.stringify(GOLD[day]), `T4 ${day}: a11y core byte-identical to v1.03`);
  assert(!!c && c.items.length === frameOf(day).length && c.lists === 1, `T4 ${day}: one list, one listitem per hour`);
  assert((html[day] || "").includes(`>${WANT[day]}</span>`), `T4 ${day}: v1.04 description present alongside`);
}

// T5 — exactly one description id; axis has no role and sits outside the list
for (const day of DAYS) {
  const h = html[day] || "";
  eq((h.match(/id="energy-hours-axis-desc"/g) || []).length, 1, `T5 ${day}: one description id`);
  const ax = h.match(/<div style="[^"]*" aria-hidden="true">(<span data-axis-label[\s\S]*?)<\/div>/);
  assert(!!ax && !/role=/.test(ax[1]) && h.indexOf(ax[0]) > h.lastIndexOf('role="listitem"'), `T5 ${day}: axis row has no role, after the list`);
}

// T6 — titles v1.04, package pinned, no timers / no 12 s tick
const page = read("app/page.tsx");
assert(page.includes('title: "Magneto — v0.21.0"') && page.includes("Magneto — v0.21.0") && page.includes("web v0.21.0)"), "T6 titles v1.55");
eq(JSON.parse(read("package.json")).version, "0.21.0", "T6 package unchanged");
assert(!/setTimeout|setInterval|magneto-refresh|AUTO_REFRESH/.test(read("lib/hours.mjs") + read("app/energy-hours-strip.tsx")), "T6 no timers / 12 s tick");

if (fails.length) {
  for (const f of fails) console.error("FAIL", f);
  console.error(`check-sr-axis: ${fails.length} of ${n} asserts FAILED`);
  process.exit(1);
}
console.log(`check-sr-axis: ${n} asserts OK`);

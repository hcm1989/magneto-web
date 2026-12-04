/**
 * CI: v1.05 screen-reader labels on the week energy strip. Visible weekday row aria-hidden; group
 * aria-describedby → one aria-hidden sr-only week sentence; today / DST bar labels say "today" and
 * the clock direction; Top days read "Mon 12 Oct" to screen readers while the ISO text node stays
 * byte-identical (Benje). Golden: scripts/fixtures/sr-week-golden.json (recorded at 027b43b, GEN=1; v1.41 re-recorded only W4 visible.caption: the 7 d error keeps the switch).
 * REAL lib/days.mjs + REAL rendered client strip (hooks stubbed to inject one result). Named FAILs.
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
const D = await import(pathToFileURL(path.join(root, "lib/days.mjs")).href);
const DST = { "2026-10-25": 25, "2027-03-28": 23, "2026-03-29": 23 };
const iso = (t, k) => new Date(Date.parse(t + "T12:00:00Z") - k * 86400000).toISOString().slice(0, 10);
const WH = [8400, null, 12400, 9100, 10350, 7600, 3200];
const week = (end, todayFlag = true) => ({ tz: "Europe/Lisbon", days: [6, 5, 4, 3, 2, 1, 0].map((k, i) => { const d = iso(end, k); const wh = WH[i]; return { day: d, wh, kwh: wh == null ? null : Math.round(wh / 100) / 10, partial: wh == null || i === 3, dst_hours: DST[d] || 24, today: todayFlag && k === 0, in_progress: todayFlag && k === 0 }; }) });
const SC = { W1: week("2026-10-16"), W2: week("2026-10-27"), W3: week("2027-03-30"), W5: week("2026-10-16", false), W6: week("2026-10-25") };
const dec = (v) => v.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

// --- REAL component render (client: useState → injected result, effects off) ---
const ts = (await import("typescript")).default;
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-week-"));
const html = {};
try {
  fs.writeFileSync(path.join(tmp, "react-stub.mjs"), `import R from ${JSON.stringify(pathToFileURL(path.join(root, "node_modules/react/index.js")).href)};
export const useState = (i) => [globalThis.__WEEK_RESULT !== undefined ? globalThis.__WEEK_RESULT : i, () => {}];
export const useEffect = () => {};
export const useRef = (v) => ({ current: v });
export default R;`);
  const src = read("app/energy-days-strip.tsx")
    .replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href)}`)
    .replace(/from "react"/, `from "./react-stub.mjs"`);
  const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  fs.writeFileSync(path.join(tmp, "strip.mjs"), out);
  const Strip = (await import(pathToFileURL(path.join(tmp, "strip.mjs")).href)).default;
  for (const [k, body] of Object.entries(SC)) { globalThis.__WEEK_RESULT = { ok: true, data: body }; html[k] = renderToStaticMarkup(React.createElement(Strip)); }
  globalThis.__WEEK_RESULT = { ok: false, error: "days unavailable" }; html.W4 = renderToStaticMarkup(React.createElement(Strip));
} catch (e) {
  assert(false, `render failed: ${e && e.message}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
const items = (h) => [...(h || "").matchAll(/<div role="listitem" title="([^"]*)"( aria-label="[^"]*")? data-state="([^"]*)" data-day="([^"]*)" data-partial="(\d)" data-today="(\d)"/g)].map((m) => [dec(m[1]), m[2] ? "ARIA-LABEL-PRESENT" : dec(m[1]), m[3], m[4], m[5], m[6]]); // v1.11: name = title (no aria-label)
/** Screen-reader core that must not change (group label, list, non-today non-DST bars). */
const core = (h) => {
  if (!h) return null;
  const g = h.match(/^<div class="energy-days" data-energy-days="1" role="group" aria-label="([^"]*)"/);
  return { group: g ? dec(g[1]) : null, lists: (h.match(/role="list"/g) || []).length, items: items(h).filter((it) => !/so far| h day/.test(it[0])), all: items(h).map((it) => it.slice(2)) };
};
/** Visible / DOM text Benje pinned: caption, max, axis labels, ISO Top-days text, error line. */
const visible = (h) => {
  if (!h) return null;
  return {
    caption: (h.match(/data-caption="1">([^<]*)</) || [])[1] || null,
    max: (h.match(/<span style="[^"]*" aria-hidden="true">(max [^<]*)</) || [])[1] || null,
    axis: [...h.matchAll(/data-axis-label="([^"]*)" data-day="[^"]*" style="[^"]*">([^<]*)</g)].map((m) => `${m[1]}=${dec(m[2])}`),
    isoTop: [...h.matchAll(/<p style="[^"]*"(?: aria-hidden="true" data-text-alt="1")?>([^<]*)<\/p>/g)].map((m) => dec(m[1])),
  };
};
const KEYS = ["W1", "W2", "W3", "W4", "W5", "W6"];
if (process.env.GEN === "1") { console.log(JSON.stringify({ _source: "magneto-web 027b43b GEN=1", core: Object.fromEntries(KEYS.map((k) => [k, core(html[k])])), visible: Object.fromEntries(KEYS.map((k) => [k, visible(html[k])])) }, null, 1)); process.exit(0); }
const G = JSON.parse(read("scripts/fixtures/sr-week-golden.json") || "{}");

// T1 per-day wording (model)
const M = Object.fromEntries(Object.entries(SC).map(([k, b]) => [k, D.buildDayBarModel(b)]));
const tip = (k, i) => M[k].bars[i].tooltip;
eq(tip("W1", 6), "Fri 16 Oct · today · 3.2 kWh so far", "T1 W1 today label");
eq(tip("W2", 4), "Sun 25 Oct · 10.4 kWh · 25 h day (clocks back)", "T1 W2 25 h label");
eq(tip("W3", 4), "Sun 28 Mar · 10.4 kWh · 23 h day (clocks forward)", "T1 W3 23 h label");
eq(tip("W6", 6), "Sun 25 Oct · today · 3.2 kWh so far · 25 h day (clocks back)", "T1 W6 today + 25 h");
eq(D.tooltipFor({ day: "2026-10-25", kwh: null, empty: true, dst_hours: 25 }), "Sun 25 Oct · no data · 25 h day (clocks back)", "T1 missing + DST");
eq(tip("W1", 1), "Sun 11 Oct · no data", "T1 missing unchanged");
eq(tip("W1", 3), "Tue 13 Oct · 9.1 kWh · partial", "T1 partial unchanged");
eq(tip("W5", 6), "Fri 16 Oct · 3.2 kWh", "T1 no today flag → plain");
assert(!Object.values(M).some((m) => m.bars.some((b) => /future|later/.test(b.tooltip))), "T1 no future/later wording");
// T2 week sentence
const WD = {
  W1: "7 days, Sat 10 Oct to Fri 16 Oct; Fri 16 Oct is today, in progress.",
  W2: "7 days, Wed 21 Oct to Tue 27 Oct; Tue 27 Oct is today, in progress; Sun 25 Oct had 25 hours (clocks back).",
  W3: "7 days, Wed 24 Mar to Tue 30 Mar; Tue 30 Mar is today, in progress; Sun 28 Mar had 23 hours (clocks forward).",
  W5: "7 days, Sat 10 Oct to Fri 16 Oct.",
  W6: "7 days, Mon 19 Oct to Sun 25 Oct; Sun 25 Oct is today, in progress; Sun 25 Oct has 25 hours (clocks back).",
};
for (const k of Object.keys(WD)) eq(M[k].weekDesc, WD[k], `T2 ${k} weekDesc`);
eq(typeof D.weekDescFor === "function" && D.weekDescFor([{ day: "x", label: "—" }, { day: "2026-10-16", label: "Fri", today: true }]), "2 days; Fri 16 Oct is today, in progress.", "T2 — endpoint → no range");
eq(D.buildDayBarModel(null).weekDesc, "", "T2 error model weekDesc empty");
// T3 rendered markup
for (const k of ["W1", "W2", "W3", "W5", "W6"]) {
  const h = html[k] || "";
  assert(/^<div class="energy-days" data-energy-days="1" role="group" aria-label="[^"]*" aria-describedby="energy-days-desc"/.test(h), `T3 ${k} group aria-describedby`);
  eq((h.match(/id="energy-days-desc"/g) || []).length, 1, `T3 ${k} one desc id`);
  const ds = h.match(/<span id="energy-days-desc" aria-hidden="true" style="[^"]*clip:rect\(0,0,0,0\)[^"]*" data-week-desc="1">([^<]*)<\/span>/);
  eq(ds && dec(ds[1]), WD[k], `T3 ${k} desc aria-hidden + sr-only + text`);
  assert(/<div style="[^"]*" aria-hidden="true"><span data-axis-label=/.test(h), `T3 ${k} weekday row aria-hidden`);
  const order = [...h.matchAll(/role="list"|aria-hidden="true"><span data-axis-label|data-text-alt="1"|data-text-alt-sr="1"|data-week-desc="1"/g)].map((m) => m[0][0] === "r" ? "list" : m[0].includes("axis") ? "axis" : m[0].includes("sr") ? "sr" : m[0].includes("week") ? "desc" : "alt").join(",");
  eq(order, "list,axis,alt,sr,desc", `T3 ${k} order`);
}
// T4 core vs golden + name (v1.09: title only, aria-label gone → second field must equal title)
for (const k of KEYS) {
  eq(JSON.stringify(core(html[k])), JSON.stringify(G.core && G.core[k]), `T4 ${k} a11y core === 027b43b`);
  assert(items(html[k]).every((it) => it[0] === it[1]), `T4 ${k} name === title (no aria-label)`);
}
assert(/id="energy-days-desc"/.test(html.W1 || ""), "T4 W1 description present");
// T5 what a screen reader reads (non-hidden text)
const spoken = (h) => (h || "").replace(/<[^>]*aria-hidden="true"[^>]*>[^<]*(?:<span[^>]*>[^<]*<\/span>)*[^<]*<\/(?:span|div|p)>/g, "").replace(/<[^>]+>/g, "|").split("|").map(dec).filter((s) => s.trim());
for (const k of ["W1", "W2", "W3"]) {
  const sp = spoken(html[k]);
  assert(!sp.some((s) => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/.test(s)), `T5 ${k} no bare weekday read`);
  assert(!sp.some((s) => /\d{4}-\d{2}-\d{2}/.test(s)), `T5 ${k} no ISO date read`);
}
eq(M.W1.textAltSr, "Top days: Mon 12 Oct 12.4 kWh; Wed 14 Oct 10.4 kWh; Tue 13 Oct 9.1 kWh.", "T5 W1 sr Top days");
assert(/data-text-alt-sr="1">Top days: Mon 12 Oct 12\.4 kWh; Wed 14 Oct 10\.4 kWh; Tue 13 Oct 9\.1 kWh\.</.test(html.W1 || ""), "T5 W1 sr Top days rendered");
assert(!/aria-describedby|energy-days-desc/.test(html.W4 || "x"), "T5 W4 error: no describedby");
// T6 pins
const page = read("app/page.tsx");
assert(page.includes('title: "Magneto — v0.21.0"') && (page.match(/v0\.21\.0/g) || []).length >= 3, "T6 titles v1.55");
eq(JSON.parse(read("package.json")).version, "0.21.0", "T6 package 0.12.0");
eq(D.DAYS_POLL_MS, 300000, "T6 days poll 300 s");
const stripSrc = read("app/energy-days-strip.tsx") + read("lib/days.mjs");
assert(!/setInterval|magneto-refresh|dangerouslySetInnerHTML|innerHTML/.test(stripSrc), "T6 no timers/refresh/innerHTML");
// T7 Benje: visible text byte-identical to 027b43b (incl. the ISO Top-days node)
for (const k of KEYS) eq(JSON.stringify(visible(html[k])), JSON.stringify(G.visible && G.visible[k]), `T7 ${k} visible text === 027b43b`);
assert(G.visible && G.visible.W1 && G.visible.W1.isoTop[0] === "Top days: 2026-10-12 12.4 kWh; 2026-10-14 10.4 kWh; 2026-10-13 9.1 kWh.", "T7 golden keeps ISO Top days");
assert(/data-text-alt-sr="1"/.test(html.W1 || ""), "T7 sr copy present alongside ISO");

if (fails.length) { for (const f of fails) console.error("FAIL", f); console.error(`check-sr-week: ${fails.length}/${n} failed`); process.exit(1); }
console.log(`check-sr-week: ${n} asserts OK`);

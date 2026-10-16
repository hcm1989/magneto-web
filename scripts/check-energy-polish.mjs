/**
 * CI: v0.95 energy polish (web). REAL lib/hours.mjs + lib/days.mjs models, and the REAL strip
 * components rendered to HTML (TSX transpiled with the repo's typescript; no new deps).
 * Covers: exact Wh/kWh text + 1 kWh boundary, the 40 Wh hour drawn (not empty), gap/future/live
 * states, DST-only offsets, captions, per-bar labels reachable (no role=img) and === tooltip,
 * the Today line tokens ("counting since"), titles/packages, and unchanged timers.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fails = [];
function assert(c, msg) {
  n++;
  if (!c) fails.push(msg);
}
const eq = (a, b, msg) => assert(a === b, `${msg}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

const H = await import(pathToFileURL(path.join(root, "lib/hours.mjs")).href);
const D = await import(pathToFileURL(path.join(root, "lib/days.mjs")).href);
const fn = (m, k) => (typeof m[k] === "function" ? m[k] : () => undefined);

// ---------- hours fixture (normal Lisbon day, 24 slots; current hour 10) ----------
const day = "2026-10-15";
const st = (h) => `${day}T${String(h).padStart(2, "0")}:00:00+01:00`;
const WH = { 0: 40, 1: 40, 2: 35, 3: 30, 4: 30, 5: 45, 6: 120, 8: 999, 9: 1620 };
const buckets = [];
for (let h = 0; h <= 10; h++) {
  if (h === 7) buckets.push({ start: st(h), kwh: 0, wh: 0, partial: true, in_progress: false });
  else if (h === 10) buckets.push({ start: st(h), kwh: 0.3, wh: 310, partial: true, in_progress: true });
  else buckets.push({ start: st(h), kwh: Math.round(WH[h] / 100) / 10, wh: WH[h], partial: false, in_progress: false });
}
buckets[5].partial = true; // 05 partial with energy
const hoursApi = { tz: "Europe/Lisbon", today: { day, buckets } };
const hm = fn(H, "buildBarModel")(hoursApi);
assert(hm && hm.ok, "hours model ok");
const hb = (h) => hm.bars[h] || {};
eq(hb(1).tooltip, "01:00–02:00 · 40 Wh", "40 Wh hour tooltip (exact Wh, not 0.0 kWh)");
eq(hb(9).tooltip, "09:00–10:00 · 1.62 kWh", "1.62 kWh hour tooltip");
eq(hb(8).tooltip, "08:00–09:00 · 999 Wh", "999 Wh stays Wh");
eq(hb(7).tooltip, "07:00–08:00 · no data", "gap tooltip");
eq(hb(10).tooltip, "10:00–11:00 · 310 Wh so far", "current hour tooltip");
eq(hb(13).tooltip, "13:00–14:00 · later today", "future tooltip");
eq(hb(5).tooltip, "05:00–06:00 · 45 Wh · partial", "partial hour with energy");
assert(!/\(\+\d\d:\d\d\)/.test(hb(1).tooltip || "x"), "no offset on a 24 h day");
assert(hb(1).empty === false, "40 Wh hour is not empty");
const minH = (b) => Math.max(b.heightPct, b.kwh > 0 || b.in_progress ? 4 : 0);
assert(hb(1).heightPct > 0 && minH(hb(1)) >= 4, "40 Wh hour drawn (height ≥ 4%)");
eq(hb(1).wh, 40, "exact wh kept");
eq(hb(7).state, "gap", "state gap");
eq(hb(10).state, "live", "state live");
eq(hb(13).state, "future", "state future");
eq(hb(9).state, "value", "state value");
eq(hb(5).state, "partial", "state partial");
eq(fn(H, "formatEnergyWh")(999), "999 Wh", "boundary 999 Wh");
eq(fn(H, "formatEnergyWh")(1000), "1.00 kWh", "boundary 1.00 kWh");
eq(fn(H, "formatEnergyWh")(0), "0 Wh", "0 Wh");
eq(H.CAPTION, "Today by hour", "hours caption");
assert(typeof hm.ariaLabel === "string" && hm.ariaLabel.startsWith("Today by hour, max 2.0 kWh, peaks 09:00 1.62 kWh, 08:00 999 Wh"), `hours aria: ${hm.ariaLabel}`);
// zero hour (no gap): wh 0, not partial
const zApi = { tz: "Europe/Lisbon", today: { day, buckets: [{ start: st(0), kwh: 0, wh: 0, partial: false, in_progress: false }, { start: st(1), kwh: 0, wh: 5, partial: false, in_progress: true }] } };
const zm = fn(H, "buildBarModel")(zApi);
eq(zm.bars?.[0]?.state, "zero", "state zero");
eq(zm.bars?.[0]?.tooltip, "00:00–01:00 · 0 Wh", "zero tooltip");

// DST day (25 Oct 2026, 25 slots) → offsets shown
const dday = "2026-10-25";
const dstStarts = fn(H, "listHourStarts")(dday, "Europe/Lisbon") || [];
eq(dstStarts.length, 25, "DST frame 25 slots");
const dApi = { tz: "Europe/Lisbon", today: { day: dday, buckets: dstStarts.slice(0, 4).map((s, i) => ({ start: s, kwh: 0.1, wh: 100, partial: false, in_progress: i === 3 })) } };
const dm = fn(H, "buildBarModel")(dApi);
eq(dm.bars?.[0]?.tooltip, "00:00–01:00 (+01:00) · 100 Wh", "DST day: offset shown");
eq(dm.bars?.[3]?.tooltip, "02:00–03:00 (+00:00) · 100 Wh so far", "DST day: live hour offset");
assert(/\(\+0[01]:00\)/.test(dm.bars?.[0]?.tooltip || ""), "DST day: offset on every hour");

// ---------- days ----------
const daysApi = {
  tz: "Europe/Lisbon",
  days: [
    { day: "2026-10-09", wh: 9800, kwh: 9.8, partial: false, dst_hours: 24, today: false, in_progress: false },
    { day: "2026-10-10", wh: null, kwh: null, partial: true, dst_hours: 24, today: false, in_progress: false },
    { day: "2026-10-11", wh: 12400, kwh: 12.4, partial: false, dst_hours: 24, today: false, in_progress: false },
    { day: "2026-10-12", wh: 5100, kwh: 5.1, partial: true, dst_hours: 24, today: false, in_progress: false },
    { day: "2026-10-13", wh: 8000, kwh: 8.0, partial: false, dst_hours: 25, today: false, in_progress: false },
    { day: "2026-10-14", wh: 11200, kwh: 11.2, partial: false, dst_hours: 24, today: false, in_progress: false },
    { day: "2026-10-15", wh: 3300, kwh: 3.3, partial: true, dst_hours: 24, today: true, in_progress: true },
  ],
};
const ym = fn(D, "buildDayBarModel")(daysApi);
const yb = (i) => ym.bars?.[i] || {};
eq(yb(2).tooltip, "Sun 11 Oct · 12.4 kWh", "day tooltip");
eq(yb(1).tooltip, "Sat 10 Oct · no data", "missing day");
eq(yb(3).tooltip, "Mon 12 Oct · 5.1 kWh · partial", "partial day");
eq(yb(6).tooltip, "Thu 15 Oct · today · 3.3 kWh so far", "today so far (v1.05)");
eq(yb(4).tooltip, "Tue 13 Oct · 8.0 kWh · 25 h day (clocks back)", "DST suffix (v1.05)");
eq(yb(6).label, "Thu", "axis keeps Thu");
eq(yb(1).state, "gap", "day state gap");
eq(yb(6).state, "live", "day state live");
eq(yb(3).state, "partial", "day state partial");
eq(D.CAPTION, "Last 7 days", "days caption");
assert(typeof ym.ariaLabel === "string" && ym.ariaLabel.startsWith("Last 7 days, max 12.5 kWh"), `days aria: ${ym.ariaLabel}`);

// ---------- REAL components rendered: per-bar labels reachable and === tooltip ----------
const ts = (await import("typescript")).default;
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-polish-"));
async function loadTsx(rel, seed) {
  let src = read(rel);
  if (seed) src = src.replace("useState<Result | null>(null)", "useState<Result | null>((globalThis as any).__SEED ?? null)");
  src = src.replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href)}`);
  const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  const f = path.join(tmp, path.basename(rel).replace(/\.tsx$/, ".mjs"));
  fs.writeFileSync(f, out);
  return (await import(pathToFileURL(f).href)).default;
}
function attrs(tag) {
  const o = {};
  for (const m of tag.matchAll(/([\w-]+)="([^"]*)"/g)) o[m[1]] = m[2].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  return o;
}
function checkStrip(name, html, model) {
  assert(!/role="img"/.test(html), `${name}: no role=img hiding the bars`);
  const root0 = attrs(html.match(/^<div[^>]*>/)?.[0] || "");
  eq(root0.role, "group", `${name}: container role=group`);
  eq(root0["aria-label"], model.ariaLabel, `${name}: group label === model aria`);
  assert(/role="list"/.test(html), `${name}: track role=list`);
  const items = [...html.matchAll(/<div[^>]*role="listitem"[^>]*>/g)].map((m) => attrs(m[0]));
  eq(items.length, model.bars.length, `${name}: one listitem per bar`);
  items.forEach((a, i) => {
    assert(a["aria-label"] && a["aria-label"] === a.title, `${name} bar ${i}: aria-label === title`);
    eq(a["aria-label"], model.bars[i].tooltip, `${name} bar ${i}: label === model tooltip`);
    eq(a["data-state"], model.bars[i].state, `${name} bar ${i}: data-state`);
    assert(!("aria-hidden" in a), `${name} bar ${i}: not aria-hidden`);
  });
  assert(html.includes(`data-caption="1">${name === "hours" ? "Today by hour" : "Last 7 days"}<`), `${name}: caption rendered`);
  return items;
}
try {
  const Hours = await loadTsx("app/energy-hours-strip.tsx");
  const hHtml = renderToStaticMarkup(React.createElement(Hours, { hours: { ok: true, data: hoursApi } }));
  const hi = checkStrip("hours", hHtml, hm);
  assert(/inset 0 1px 0 rgba\(229, ?231, ?235, ?0\.6\)/.test(hHtml), "hours: live edge on in-progress bar");
  const gapTag = (hHtml.match(/<div[^>]*data-state="gap"[^>]*>/) || [""])[0];
  assert(/height:6px/.test(gapTag) && /border:1px dashed rgba\(255, ?255, ?255, ?0\.18\)/.test(gapTag), "hours: gap is a 6px dashed outline");
  assert(hi.length === 24 && hi[1]["aria-label"] === "01:00–02:00 · 40 Wh", "hours: 40 Wh label reachable");
  globalThis.__SEED = { ok: true, data: daysApi };
  const Days = await loadTsx("app/energy-days-strip.tsx", true);
  const dHtml = renderToStaticMarkup(React.createElement(Days));
  const di = checkStrip("days", dHtml, ym);
  assert(di.length === 7 && di[6]["aria-label"] === "Thu 15 Oct · today · 3.3 kWh so far", "days: today label reachable");
} catch (e) {
  assert(false, `render failed: ${e && e.message}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ---------- Today line ----------
const page = strip(read("app/page.tsx"));
assert(/data-today-token="today"/.test(page) && /whiteSpace: "nowrap" }} data-today-token="today"/.test(page), "Today token nowrap");
assert(/whiteSpace: "nowrap" }} data-today-token="yesterday"/.test(page), "yesterday token nowrap");
assert(/whiteSpace: "nowrap" }} data-today-token="since"/.test(page), "since token nowrap");
assert(/\{" "\}\s*<span[^>]*data-today-token="yesterday"/.test(page) && /\{" "\}\s*<span[^>]*data-today-token="since"/.test(page), "a plain space (wrap point) between tokens");
assert(/· counting since \{energyToday\.since\}/.test(page), "'counting since' wording");
assert(!/data from \{energyToday/.test(page), "old 'data from' wording gone");
assert(/Today \{Number\(energyToday\.today_kwh\)\.toFixed\(1\)\} kWh/.test(page), "Today value text unchanged");

// ---------- titles, packages, timers ----------
assert(page.includes('title: "Magneto — v1.07"') && page.includes("Magneto — v1.07") && page.includes("web v1.07)"), "titles v1.07");
eq(JSON.parse(read("package.json")).version, "0.12.0", "package unchanged");
eq(D.DAYS_POLL_MS, 300000, "days 5 min chain unchanged");
const hs = strip(read("app/energy-hours-strip.tsx"));
assert(!/setInterval|setTimeout|useEffect|magneto-refresh/.test(hs), "hours strip adds no timers");
const ds = strip(read("app/energy-days-strip.tsx"));
assert(!/setInterval|setTimeout|magneto-refresh/.test(ds), "days strip: no extra timer / 12 s hook");
eq((ds.match(/createIngestPoller\(/g) || []).length, 1, "days strip: one poller chain");
eq((ds.match(/intervalMs:/g) || []).length, 1, "days strip: one interval");
assert(/intervalMs: DAYS_POLL_MS,/.test(ds), "days strip: chain uses DAYS_POLL_MS");
assert(!/setInterval|setTimeout/.test(page), "page adds no timers");
assert(!/setInterval|setTimeout/.test(strip(read("lib/hours.mjs"))) && !/setInterval|setTimeout/.test(strip(read("lib/days.mjs"))), "libs add no timers");

if (fails.length) {
  for (const f of fails) console.error("FAIL", f);
  console.error(`check-energy-polish: ${fails.length} of ${n} asserts FAILED`);
  process.exit(1);
}
console.log(`check-energy-polish: ${n} asserts OK`);

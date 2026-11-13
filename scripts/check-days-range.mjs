/**
 * CI: v1.39 — 30-day view on the existing week strip (days=31 = 30 completed Lisbon days + today).
 * REAL lib/days.mjs, REAL app/api/days/route.ts + lib/magneto.ts (transpiled, fetch stubbed), REAL strip render.
 * T1 lib: exports; parseDaysParam / normalizeDaysRange / readStoredRange / writeStoredRange tables.
 * T2 proxy: /api/days → upstream ?days=7; ?days=31 → ?days=31; anything else (30, 32, 0, 31abc, repeated…) → 400, 0 calls.
 * T3 model: 31-row fixture ending Tue 27 Oct 2026 (25 h day Sun 25 Oct, 2 missing, 1 partial, today live): thinned axis,
 *    SR label/desc wording, Σ (completed, partial incl.) / avg (full days only), all-null → avg null, 7-row model unchanged.
 * T4 render 30 d: 31 listitems (title only), caption button names both states, readout + SR summary, DST tick, avg line;
 *    the client asks /api/days?days=31 for 30 d, /api/days for 7 d; stored "31" is read once after mount; the switch
 *    writes/removes the per-browser key.
 * T6 leading-null 30 d (shape of the real Pi days=31 on 2026-10-23: 31 rows 23 Sep..23 Oct, the oldest 16 null, then
 *    14 full days, today in progress): quiet gap slots (no error, no NaN, no "0.0 kWh"), Σ/avg over the 14 full days,
 *    readout "14/30 full days", same DOM skeleton as the full-data 30 d render (no layout jump).
 * T5 pins: titles v1.39 ×3, package 0.12.0, storage access only inside try, no raw-HTML sinks.
 * Named FAILs, never a crash.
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
const dec = (s) => String(s).replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const libUrl = (f) => JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href);
process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:9";
process.env.MAGNETO_API_TOKEN = "check-dummy-token";

const D = await import(pathToFileURL(path.join(root, "lib/days.mjs")).href);
const fn = (k) => (typeof D[k] === "function" ? D[k] : null);

// ---------- T1 lib ----------
for (const k of ["parseDaysParam", "normalizeDaysRange", "readStoredRange", "writeStoredRange", "summarizeWindow"]) assert(!!fn(k), `T1 export ${k}`);
eq(JSON.stringify(D.DAYS_RANGES), "[7,31]", "T1 DAYS_RANGES");
eq(D.DAYS_RANGE_KEY, "magneto.web.daysRange", "T1 DAYS_RANGE_KEY");
eq(D.CAPTION_30, "30 days + today", "T1 CAPTION_30");
eq(D.CAPTION, "Last 7 days", "T1 CAPTION unchanged");
assert(!("DAYS_QUERY" in D), "T1 unused DAYS_QUERY removed");
if (fn("parseDaysParam")) {
  for (const [s, want] of [[null, 7], [undefined, 7], ["7", 7], ["31", 31], ["30", null], ["32", null], ["0", null], ["-1", null], ["1", null], ["31abc", null], ["1e1", null], [" 31", null], ["31 ", null], ["07", null], ["", null], ["7.0", null]])
    eq(D.parseDaysParam(s), want, `T1 parseDaysParam(${JSON.stringify(s)})`);
}
if (fn("normalizeDaysRange")) for (const [x, want] of [[31, 31], [7, 7], ["31", 7], [30, 7], [null, 7], [undefined, 7], [{ ok: true }, 7]]) eq(D.normalizeDaysRange(x), want, `T1 normalizeDaysRange(${JSON.stringify(x)})`);
const mem = (init = {}) => { const m = { ...init }; return { m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; };
if (fn("readStoredRange")) {
  eq(D.readStoredRange(mem({ "magneto.web.daysRange": "31" })), 31, "T1 readStoredRange '31'");
  for (const v of ["7", "30", "32", "true", ""]) eq(D.readStoredRange(mem({ "magneto.web.daysRange": v })), 7, `T1 readStoredRange ${JSON.stringify(v)}`);
  eq(D.readStoredRange(mem()), 7, "T1 readStoredRange missing");
  eq(D.readStoredRange(null), 7, "T1 readStoredRange no storage");
  eq(D.readStoredRange({ getItem() { throw new Error("SecurityError"); } }), 7, "T1 readStoredRange throwing storage → 7");
}
if (fn("writeStoredRange")) {
  const s = mem();
  D.writeStoredRange(s, 31); eq(s.m["magneto.web.daysRange"], "31", "T1 write 31 stores '31'");
  D.writeStoredRange(s, 7); assert(!("magneto.web.daysRange" in s.m), "T1 write 7 removes the key");
  let threw = false;
  try { D.writeStoredRange({ setItem() { throw new Error("QuotaExceeded"); }, removeItem() { throw new Error("x"); } }, 31); } catch { threw = true; }
  assert(!threw, "T1 writeStoredRange never throws");
}

// ---------- T2 proxy (route + magneto, fetch stubbed) ----------
let calls = [];
const okDays = (k) => ({ tz: "Europe/Lisbon", days_requested: k, days: [] });
globalThis.fetch = async (u) => {
  const url = new URL(String(u));
  calls.push(url.pathname + url.search);
  const k = Number(url.searchParams.get("days")) || 7;
  return new Response(JSON.stringify(okDays(k)), { status: 200, headers: { "content-type": "application/json" } });
};
const ts = (await import("typescript")).default;
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-drange-"));
const tx = (src, jsx = false) => ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, ...(jsx ? { jsx: ts.JsxEmit.ReactJSX } : {}) } }).outputText;
const libs = (src) => src.replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${libUrl(f)}`);
let GET = null;
let Strip = null;
try {
  fs.writeFileSync(path.join(tmp, "magneto.mjs"), tx(libs(read("lib/magneto.ts"))));
  const routeSrc = libs(read("app/api/days/route.ts")).replace(/from "@\/lib\/magneto"/, `from ${JSON.stringify(pathToFileURL(path.join(tmp, "magneto.mjs")).href)}`);
  fs.writeFileSync(path.join(tmp, "route.mjs"), tx(routeSrc));
  GET = (await import(pathToFileURL(path.join(tmp, "route.mjs")).href)).GET;
  // React stub: state/refs keyed by their initial value (null = result, 7 = range / shown range).
  fs.writeFileSync(path.join(tmp, "react-stub.mjs"), `import R from ${JSON.stringify(pathToFileURL(path.join(root, "node_modules/react/index.js")).href)};
export const useState = (i) => [i === null ? globalThis.__R : i === 7 ? globalThis.__RANGE : i, (v) => { (globalThis.__SETS ||= []).push([i, v]); }];
export const useEffect = (f) => { (globalThis.__EFFECTS ||= []).push(f); };
export const useRef = (v) => ({ current: v === 7 ? globalThis.__RANGE : v === false ? globalThis.__READ : v });
export default R;`);
  fs.writeFileSync(path.join(tmp, "strip.mjs"), tx(libs(read("app/energy-days-strip.tsx")).replace(/from "react"/, `from "./react-stub.mjs"`), true));
  Strip = (await import(pathToFileURL(path.join(tmp, "strip.mjs")).href)).default;
} catch (e) {
  assert(false, `T2/T4 load failed: ${e && e.message}`);
}
async function hit(q) {
  calls = [];
  try {
    const res = await GET(new Request("http://127.0.0.1:3000/api/days" + q));
    let body = null;
    try { body = await res.json(); } catch { /* */ }
    return { status: res.status, body, calls: [...calls], cache: res.headers.get("cache-control") };
  } catch (e) {
    return { status: -1, body: String(e && e.message), calls: [...calls] };
  }
}
if (GET) {
  let r = await hit("");
  eq(r.status, 200, "T2 /api/days → 200");
  eq(JSON.stringify(r.calls), JSON.stringify(["/telemetry/mystique/energy/days?days=7"]), "T2 /api/days → upstream days=7 once");
  r = await hit("?days=7");
  eq(JSON.stringify(r.calls), JSON.stringify(["/telemetry/mystique/energy/days?days=7"]), "T2 ?days=7 → upstream days=7");
  r = await hit("?days=31");
  eq(r.status, 200, "T2 ?days=31 → 200");
  eq(JSON.stringify(r.calls), JSON.stringify(["/telemetry/mystique/energy/days?days=31"]), "T2 ?days=31 → upstream days=31 once");
  eq(r.body && r.body.ok, true, "T2 ?days=31 body ok");
  for (const q of ["?days=32", "?days=30", "?days=0", "?days=-1", "?days=31abc", "?days=1e1", "?days=", "?days=%2031", "?days=7&days=31", "?days=31&days=31"]) {
    r = await hit(q);
    eq(r.status, 400, `T2 ${q} → 400`);
    eq(r.calls.length, 0, `T2 ${q} → no upstream call`);
    eq(r.cache, "no-store", `T2 ${q} → no-store`);
    eq(r.body && r.body.ok, false, `T2 ${q} → ok:false`);
  }
} else assert(false, "T2 route GET not loaded");

// ---------- T3 model ----------
const KWH = [9.8, 11.2, 10.4, 12.9, 8.7, 9.1, null, 10.6, 13.4, 14.2, 9.9, 8.8, 10.1, 11.7, 12.3, null, 9.4, 10.8, 11.1, 13.9, 12.6, 7.2, 9.7, 10.3, 11.8, 12.1, 10.9, 9.6, 13.1, 10.2, 4.3];
const body = (nDays, kwhList = KWH) => {
  const end = Date.parse("2026-10-27T12:00:00Z");
  const days = [];
  for (let i = nDays - 1; i >= 0; i--) {
    const day = new Date(end - i * 86400000).toISOString().slice(0, 10);
    const k = kwhList[kwhList.length - 1 - i];
    days.push({ day, day_start: day + "T00:00:00+01:00", wh: k == null ? null : Math.round(k * 1000), kwh: k, partial: k == null || day === "2026-10-13", dst_hours: day === "2026-10-25" ? 25 : 24, today: i === 0, in_progress: i === 0 });
  }
  return { tz: "Europe/Lisbon", days_requested: nDays, days };
};
const B31 = body(31);
eq(B31.days[0].day, "2026-09-27", "T3 fixture starts Sun 27 Sep");
let m31 = null;
try { m31 = D.buildDayBarModel(B31, null, { range: 31 }); } catch (e) { assert(false, `T3 model threw ${e && e.message}`); }
if (m31 && m31.ok) {
  eq(m31.bars.length, 31, "T3 31 bars");
  const shown = m31.axisLabels.filter((l) => l.label !== "");
  eq(JSON.stringify(shown.map((l) => l.idx)), "[2,9,16,23,30]", "T3 axis labels only every 7th day back from today");
  eq(JSON.stringify(shown.map((l) => l.label)), JSON.stringify(["29", "6", "13", "20", "27"]), "T3 axis labels are day-of-month");
  eq(m31.axisLabels.length, 31, "T3 one axis slot per bar");
  assert(/^Last 30 days and today, max 15\.0 kWh, peaks Tue 6 Oct 14\.2 kWh, Fri 16 Oct 13\.9 kWh, Mon 5 Oct 13\.4 kWh$/.test(m31.ariaLabel), `T3 group label: got ${JSON.stringify(m31.ariaLabel)}`);
  assert(m31.weekDesc.includes("Sun 25 Oct had 25 hours (clocks back)"), `T3 desc names the 25 h day: ${JSON.stringify(m31.weekDesc)}`);
  assert(m31.weekDesc.includes("Tue 27 Oct is today, in progress"), "T3 desc names today in progress");
  const w = m31.window || {};
  eq(w.days, 30, "T3 window: 30 completed days (today excluded)");
  eq(w.missing, 2, "T3 window: 2 missing");
  eq(w.partial, 1, "T3 window: 1 partial");
  eq(w.complete, 27, "T3 window: 27 full days");
  const done = B31.days.slice(0, 30);
  const sumWh = done.filter((d) => d.wh != null).reduce((s, d) => s + d.wh, 0);
  const full = done.filter((d) => d.wh != null && !d.partial);
  eq(w.totalKwh, sumWh / 1000, "T3 Σ = completed days with data (partial incl., today excl.) from wh");
  eq(w.avgKwh, full.reduce((s, d) => s + d.wh, 0) / full.length / 1000, "T3 avg over full days only");
  eq(m31.windowLine, `Σ ${(sumWh / 1000).toFixed(1)} kWh · avg ${(full.reduce((s, d) => s + d.wh, 0) / full.length / 1000).toFixed(1)} kWh/day · 27/30 full days`, "T3 readout line");
  eq(m31.windowSr, `30 completed days, Sun 27 Sep to Mon 26 Oct: total ${(sumWh / 1000).toFixed(1)} kWh; average ${(full.reduce((s, d) => s + d.wh, 0) / full.length / 1000).toFixed(1)} kWh per full day over 27 full days; 2 missing, 1 partial; today not included.`, "T3 SR summary");
  assert(typeof m31.avgPct === "number" && m31.avgPct > 0 && m31.avgPct < 100, "T3 avg line position");
  // wh fallback: kwh × 1000 when wh is absent
  const noWh = body(31); noWh.days.forEach((d) => { delete d.wh; });
  eq(D.buildDayBarModel(noWh, null, { range: 31 }).window?.totalKwh, sumWh / 1000, "T3 Σ falls back to kwh×1000");
} else assert(false, "T3 31-row model not ok");
const allNull = D.buildDayBarModel(body(31, KWH.map((k, i) => (i === 30 ? 1.2 : null))), null, { range: 31 });
eq(allNull.window?.avgKwh, null, "T3 all-null: avg null");
assert(typeof allNull.windowLine === "string" && allNull.windowLine.includes("avg — kWh/day"), "T3 all-null: 'avg —'");
eq(allNull.avgPct, null, "T3 all-null: no avg line");
const B7 = body(7);
eq(JSON.stringify(D.buildDayBarModel(B7, null, { range: 7 })), JSON.stringify(D.buildDayBarModel(B7)), "T3 7-row model with range 7 === no-range call");
assert(!("window" in D.buildDayBarModel(B7)) && !("windowLine" in D.buildDayBarModel(B7)), "T3 7 d model has no window keys");
eq(D.buildDayBarModel(null, { message: "days unavailable" }, { range: 31 }).ok, false, "T3 error model stays an error in 30 d");

// ---------- T4 render ----------
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], dec(m[2])]));
function render(result, range) {
  globalThis.__R = result; globalThis.__RANGE = range; globalThis.__READ = true; globalThis.__SETS = []; globalThis.__EFFECTS = [];
  return renderToStaticMarkup(React.createElement(Strip));
}
const findEl = (node, pred) => {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) { for (const c of node) { const r = findEl(c, pred); if (r) return r; } return null; }
  if (pred(node)) return node;
  return findEl(node.props && node.props.children, pred);
};
if (Strip) {
  let h = "";
  try { h = render({ ok: true, data: B31 }, 31); } catch (e) { assert(false, `T4 render threw ${e && e.message}`); }
  const items = [...h.matchAll(/<div[^>]*role="listitem"[^>]*>/g)].map((x) => attrs(x[0]));
  eq(items.length, 31, "T4 31 listitems");
  const mm = D.buildDayBarModel(B31, null, { range: 31 });
  items.forEach((b, i) => {
    eq(b.title, mm.bars[i]?.tooltip, `T4 bar ${i} title === model tooltip`);
    assert(!("aria-label" in b) && !("tabindex" in b), `T4 bar ${i}: no aria-label / tabindex`);
  });
  const g = attrs(h.match(/^<div[^>]*>/)?.[0] || "");
  assert((g["aria-label"] || "").startsWith("Last 30 days and today, max "), `T4 group label 30 d: ${JSON.stringify(g["aria-label"])}`);
  const btn = attrs(h.match(/<button[^>]*>/)?.[0] || "");
  eq(btn.type, "button", "T4 caption is a button");
  eq(btn["aria-label"], "30 days and today, show last 7 days", "T4 30 d button name");
  assert(!("aria-pressed" in btn), "T4 no aria-pressed");
  assert(/data-caption="1">30 days \+ today</.test(h), "T4 caption text 30 d");
  assert(/<div[^>]*data-window-line="1"[^>]*>/.test(h) && /aria-hidden="true" data-window-line="1"/.test(h), "T4 readout present, aria-hidden");
  const line = dec((h.match(/data-window-line="1">(.*?)<\/div>/) || [])[1] || "").replace(/<[^>]*>/g, "");
  eq(line, mm.windowLine, "T4 readout text");
  eq(dec((h.match(/data-window-sr="1">([^<]*)</) || [])[1] || ""), mm.windowSr, "T4 SR summary rendered");
  const ticks = [...h.matchAll(/data-day="([^"]*)"[^>]*><span[^>]*data-dst-tick="(\d+)"/g)].map((x) => `${x[1]}:${x[2]}`);
  eq(JSON.stringify(ticks), JSON.stringify(["2026-10-25:25"]), "T4 DST tick only under the 25 h day");
  eq((h.match(/data-avg-line="1"/g) || []).length, 1, "T4 one avg line");
  assert(/border-top:1px dashed rgba\(125, ?211, ?252, ?0\.55\)/.test(h), "T4 avg line dashed cyan");
  // 7 d: button name + no 30 d extras
  let h7 = "";
  try { h7 = render({ ok: true, data: B7 }, 7); } catch (e) { assert(false, `T4 7 d render threw ${e && e.message}`); }
  eq(attrs(h7.match(/<button[^>]*>/)?.[0] || "")["aria-label"], "Last 7 days, show 30 days and today", "T4 7 d button name");
  assert(/data-caption="1">Last 7 days</.test(h7), "T4 7 d caption unchanged");
  assert(!/data-window-line|data-window-sr|data-avg-line|data-dst-tick/.test(h7), "T4 7 d has none of the 30 d extras");
  // 30 d error keeps the switch
  let he = "";
  try { he = render({ ok: false, error: "days unavailable" }, 31); } catch { /* */ }
  assert(/<button[^>]*aria-label="30 days and today, show last 7 days"/.test(he) && /days unavailable/.test(he), "T4 30 d error keeps the switch");

  // client fetch + storage (effects run against stubs)
  const store = mem();
  globalThis.window = { localStorage: store };
  globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
  const seen = [];
  globalThis.fetch = async (u) => { seen.push(String(u)); return new Response(JSON.stringify({ ok: true, data: B31 }), { status: 200 }); };
  const runEffect = async (result, range, read) => {
    globalThis.__R = result; globalThis.__RANGE = range; globalThis.__READ = read; globalThis.__SETS = []; globalThis.__EFFECTS = [];
    seen.length = 0;
    let tree = null;
    try { tree = Strip(); } catch (e) { assert(false, `T4 call threw ${e && e.message}`); }
    let cleanup;
    try { for (const f of globalThis.__EFFECTS) cleanup = f() || cleanup; } catch (e) { assert(false, `T4 effect threw ${e && e.message}`); }
    await new Promise((r) => setTimeout(r, 20));
    try { if (typeof cleanup === "function") cleanup(); } catch { /* */ }
    return { tree, sets: [...globalThis.__SETS], urls: [...seen] };
  };
  let r = await runEffect(null, 31, true);
  eq(JSON.stringify(r.urls), JSON.stringify(["/api/days?days=31"]), "T4 30 d client asks /api/days?days=31");
  r = await runEffect(null, 7, true);
  eq(JSON.stringify(r.urls), JSON.stringify(["/api/days"]), "T4 7 d client asks /api/days (unchanged)");
  store.setItem("magneto.web.daysRange", "31");
  r = await runEffect(null, 7, false);
  eq(r.urls.length, 0, "T4 stored 31: no 7 d fetch first");
  assert(r.sets.some(([i, v]) => i === 7 && v === 31), "T4 stored 31 → range set to 31 after mount");
  store.removeItem("magneto.web.daysRange");
  r = await runEffect({ ok: true, data: B7 }, 7, true);
  const b7 = findEl(r.tree, (el) => el.type === "button");
  try { b7 && b7.props.onClick(); } catch (e) { assert(false, `T4 click threw ${e && e.message}`); }
  eq(store.getItem("magneto.web.daysRange"), "31", "T4 tap in 7 d stores '31'");
  assert(globalThis.__SETS.some(([i, v]) => i === 7 && v === 31), "T4 tap in 7 d → range 31");
  r = await runEffect({ ok: true, data: B31 }, 31, true);
  const b31 = findEl(r.tree, (el) => el.type === "button");
  try { b31 && b31.props.onClick(); } catch (e) { assert(false, `T4 click threw ${e && e.message}`); }
  eq(store.getItem("magneto.web.daysRange"), null, "T4 tap in 30 d removes the key");
  assert(globalThis.__SETS.some(([i, v]) => i === 7 && v === 7), "T4 tap in 30 d → range 7");
  globalThis.window = { get localStorage() { throw new Error("SecurityError"); } };
  r = await runEffect(null, 7, false);
  eq(JSON.stringify(r.urls), JSON.stringify(["/api/days"]), "T4 blocked storage → 7 d, no crash");
  delete globalThis.window; delete globalThis.document;
} else assert(false, "T4 strip not loaded");
// ---------- T6 leading-null 30 d (real Pi shape, 2026-10-23) ----------
const LEAD_KWH = [...Array(16).fill(null), 10.4, 12.9, 8.7, 9.1, 10.6, 13.4, 14.2, 9.9, 8.8, 10.1, 11.7, 12.3, 9.4, 10.8, 3.1];
const leadBody = () => {
  const end = Date.parse("2026-10-23T12:00:00Z");
  const days = [];
  for (let i = 30; i >= 0; i--) {
    const day = new Date(end - i * 86400000).toISOString().slice(0, 10);
    const k = LEAD_KWH[30 - i];
    days.push({ day, day_start: day + "T00:00:00+01:00", wh: k == null ? null : Math.round(k * 1000), kwh: k, partial: k == null, dst_hours: 24, today: i === 0, in_progress: i === 0 });
  }
  return { tz: "Europe/Lisbon", days_requested: 31, days };
};
const BL = leadBody();
eq(`${BL.days[0].day}..${BL.days[30].day}`, "2026-09-23..2026-10-23", "T6 fixture spans 23 Sep..23 Oct");
eq(BL.days.filter((d) => d.kwh == null).length, 16, "T6 fixture: 16 null days");
const leadDone = BL.days.slice(0, 30).filter((d) => d.wh != null);
const leadWh = leadDone.reduce((a, d) => a + d.wh, 0);
let mL = null;
try { mL = D.buildDayBarModel(BL, null, { range: 31 }); } catch (e) { assert(false, `T6 model threw ${e && e.message}`); }
if (mL && mL.ok) {
  const w = mL.window || {};
  eq(w.days, 30, "T6 window: 30 completed days");
  eq(w.complete, 14, "T6 window: 14 full days");
  eq(w.missing, 16, "T6 window: 16 missing");
  eq(w.partial, 0, "T6 window: 0 partial");
  eq(w.totalKwh, leadWh / 1000, "T6 Σ over the 14 days with data");
  eq(w.avgKwh, leadWh / 14 / 1000, "T6 avg = Σ / 14 full days (not / 30)");
  eq(mL.windowLine, `Σ ${(leadWh / 1000).toFixed(1)} kWh · avg ${(leadWh / 14 / 1000).toFixed(1)} kWh/day · 14/30 full days`, "T6 readout 14/30 full days");
  assert(typeof mL.windowSr === "string" && mL.windowSr.includes("over 14 full days; 16 missing, 0 partial; today not included."), `T6 SR summary: ${JSON.stringify(mL.windowSr)}`);
  assert(!/NaN|undefined|Infinity/.test(JSON.stringify(mL)), "T6 model: no NaN / undefined / Infinity text");
  mL.bars.slice(0, 16).forEach((b, i) => {
    eq(b.state, "gap", `T6 leading bar ${i} is a quiet gap slot`);
    assert(/ · no data$/.test(b.tooltip) && !/kWh/.test(b.tooltip), `T6 leading bar ${i} tooltip "no data", no kWh: ${JSON.stringify(b.tooltip)}`);
  });
  eq(JSON.stringify(mL.axisLabels.filter((l) => l.label !== "").map((l) => `${l.idx}=${l.label}`)), JSON.stringify(["2=25", "9=2", "16=9", "23=16", "30=23"]), "T6 thinned axis labels (day of month, also under gaps)");
  assert(/^Last 30 days and today, max 15\.0 kWh, peaks Thu 15 Oct 14\.2 kWh, /.test(mL.ariaLabel), `T6 group label: ${JSON.stringify(mL.ariaLabel)}`);
  assert(typeof mL.avgPct === "number" && Number.isFinite(mL.avgPct) && mL.avgPct > 0 && mL.avgPct < 100, "T6 avg line inside the track");
} else assert(false, "T6 leading-null model not ok");
if (Strip) {
  let hL = "", hF = "";
  try { hL = render({ ok: true, data: BL }, 31); hF = render({ ok: true, data: B31 }, 31); } catch (e) { assert(false, `T6 render threw ${e && e.message}`); }
  eq([...hL.matchAll(/role="listitem"/g)].length, 31, "T6 render: 31 slots");
  eq([...hL.matchAll(/role="listitem"[^>]*data-state="gap"/g)].length, 16, "T6 render: 16 gap slots");
  assert(!/NaN|undefined|Infinity/.test(hL), "T6 render: no NaN / undefined / Infinity");
  assert(!/unavailable|#9ca3af/.test(hL.replace(/<span[^>]*data-partial-marker[^>]*><\/span>/g, "")), "T6 render: no error line / error styling");
  assert(!/(^|[^\d.])0\.0 kWh/.test(dec(hL)), "T6 render: no 0.0 kWh text");
  const line = dec((hL.match(/data-window-line="1">(.*?)<\/div>/) || [])[1] || "").replace(/<[^>]*>/g, "");
  assert(line.endsWith("· 14/30 full days"), `T6 render readout: ${JSON.stringify(line)}`);
  eq((hL.match(/data-avg-line="1"/g) || []).length, 1, "T6 render: avg line drawn");
  // Partial marker / DST tick are absolutely positioned decorations of specific days, not layout.
  const skel = (h) => h.replace(/<span[^>]*data-(?:partial-marker|dst-tick)="[^"]*"[^>]*><\/span>/g, "").replace(/>[^<]*</g, "><").replace(/="[^"]*"/g, '=""');
  assert(/data-window-line=/.test(hL) && skel(hL) === skel(hF), "T6 render: 30 d readout row present + same DOM skeleton as full-data 30 d (no layout jump)");
}

fs.rmSync(tmp, { recursive: true, force: true });

// ---------- T5 pins ----------
const page = read("app/page.tsx");
assert(page.includes('title: "Magneto — v0.16.0"') && /<h1[\s\S]*?Magneto — v0\.16\.0/.test(page) && page.includes("web v0.16.0)"), "T5 titles v1.55 ×3");
eq(JSON.parse(read("package.json") || "{}").version, "0.16.0", "T5 package stays 0.12.0");
const stripSrc = read("app/energy-days-strip.tsx");
const libSrc = read("lib/days.mjs");
eq((stripSrc.match(/localStorage/g) || []).length, 1, "T5 strip touches localStorage once");
assert(/try \{\s*return typeof window === "undefined" \? null : window\.localStorage;/.test(stripSrc), "T5 strip storage access inside try");
assert(/export function readStoredRange[^]*?try \{[^]*?getItem\(/.test(libSrc) && /export function writeStoredRange[^]*?try \{[^]*?setItem\([^]*?removeItem\(/.test(libSrc), "T5 lib storage access inside try");
assert(!/useState<DaysRange>\(\s*readStoredRange/.test(stripSrc), "T5 storage not read in the useState initializer");
for (const [f, s] of [["strip", stripSrc], ["lib", libSrc], ["route", read("app/api/days/route.ts")]]) assert(!/innerHTML|dangerouslySetInnerHTML|__html/.test(s), `T5 ${f}: no raw-HTML sink`);
assert(stripSrc.includes("useState<Result | null>(null)"), "T5 result state literal unchanged");

if (fails.length) {
  for (const f of fails) console.error("FAIL", f);
  console.error(`check-days-range: ${fails.length} of ${n} asserts FAILED`);
  process.exit(1);
}
console.log(`check-days-range: ${n} asserts OK`);

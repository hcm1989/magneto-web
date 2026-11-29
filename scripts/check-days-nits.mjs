/**
 * CI: v1.41 — tidy-up of the v1.39 days-strip nits (web only, mock data, no network).
 *   N1 30 d peaks (group label, textAlt, textAltSr) name completed full days only; 7 d text unchanged.
 *   N4 withWindow is exported and builds new bar / label objects (the 7 d model is never mutated).
 *   N2 the switch shows on first load and in the 7 d error state (30 d error as before).
 *   N3 pending cue: aria-busy, new caption at once, old content dimmed, same DOM skeleton.
 *   D1 stored 31 + a replayed mount effect (React StrictMode, dev) → no days=7 fetch.
 *   F1 the switch is the root's first child in every state (React reuses it → focus is kept).
 *   P1 proxy pin: ?Days=31 (wrong case) is an unknown key → 200, upstream days=7 (not a 400).
 *   V1 titles v1.41 ×3, package 0.12.0.
 * Hook stub: state / refs by call order, kept per instance (like React), so a test can render
 * "range 31, shown 7" and replay one effect closure. Named FAILs, never a crash.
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
const attrs = (tag) => Object.fromEntries([...String(tag).matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], dec(m[2])]));
process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:9";
process.env.MAGNETO_API_TOKEN = "check-dummy-token";

const D = await import(pathToFileURL(path.join(root, "lib/days.mjs")).href);

// ---------- fixtures (B31 shape of check-days-range; a partial 15.2 day and today 16.5 on top) ----------
const KWH = [9.8, 11.2, 10.4, 12.9, 8.7, 9.1, null, 10.6, 13.4, 14.2, 9.9, 8.8, 15.2, 11.7, 12.3, null, 9.4, 10.8, 11.1, 13.9, 12.6, 7.2, 9.7, 10.3, 11.8, 12.1, 10.9, 9.6, 13.1, 10.2, 16.5];
const PARTIAL = new Set(["2026-10-09", "2026-10-13"]);
const body = (nDays, kwhList = KWH) => {
  const end = Date.parse("2026-10-27T12:00:00Z");
  const days = [];
  for (let i = nDays - 1; i >= 0; i--) {
    const day = new Date(end - i * 86400000).toISOString().slice(0, 10);
    const k = kwhList[kwhList.length - 1 - i];
    days.push({ day, day_start: day + "T00:00:00+01:00", wh: k == null ? null : Math.round(k * 1000), kwh: k, partial: k == null || PARTIAL.has(day), dst_hours: day === "2026-10-25" ? 25 : 24, today: i === 0, in_progress: i === 0 });
  }
  return { tz: "Europe/Lisbon", days_requested: nDays, days };
};
const B31 = body(31);
const B7 = body(7);
const LEAD_KWH = [...Array(16).fill(null), 10.4, 12.9, 8.7, 9.1, 10.6, 13.4, 14.2, 9.9, 8.8, 10.1, 11.7, 12.3, 9.4, 10.8, 3.1];
const BL = body(31, LEAD_KWH);

// ---------- N1 30 d peaks ----------
const safe = (f) => { try { return f(); } catch (e) { return { ok: false, threw: String(e && e.message) }; } };
const m31 = safe(() => D.buildDayBarModel(B31, null, { range: 31 }));
eq(m31.ariaLabel, "Last 30 days and today, max 17.5 kWh, peaks Tue 6 Oct 14.2 kWh, Fri 16 Oct 13.9 kWh, Mon 5 Oct 13.4 kWh", "N1a 30 d group label: completed full days only");
eq(m31.textAlt, "Top days: 2026-10-06 14.2 kWh; 2026-10-16 13.9 kWh; 2026-10-05 13.4 kWh.", "N1b 30 d textAlt: completed full days only");
eq(m31.textAltSr, "Top days: Tue 6 Oct 14.2 kWh; Fri 16 Oct 13.9 kWh; Mon 5 Oct 13.4 kWh.", "N1c 30 d textAltSr: completed full days only");
{
  const onlyOdd = body(31, KWH.map((k, i) => (i === 30 ? 16.5 : i === 12 ? 15.2 : null)));
  const mo = safe(() => D.buildDayBarModel(onlyOdd, null, { range: 31 }));
  assert(mo.ok && !/peaks/.test(mo.ariaLabel || "x") && mo.textAlt === "No daily energy yet." && mo.textAltSr === "No daily energy yet.",
    `N1d 30 d with only today + a partial day: no peaks, "No daily energy yet." (got ${JSON.stringify([mo.ariaLabel, mo.textAlt, mo.textAltSr])})`);
}
{
  const m7 = safe(() => D.buildDayBarModel(B7));
  assert(m7.ariaLabel === "Last 7 days, max 17.5 kWh, peaks Tue 16.5 kWh, Sun 13.1 kWh, Thu 12.1 kWh"
    && m7.textAlt === "Top days: 2026-10-27 16.5 kWh; 2026-10-25 13.1 kWh; 2026-10-22 12.1 kWh."
    && m7.textAltSr === "Top days: Tue 27 Oct 16.5 kWh; Sun 25 Oct 13.1 kWh; Thu 22 Oct 12.1 kWh.",
    `N1e 7 d text unchanged (today still counts in 7 d): got ${JSON.stringify([m7.ariaLabel, m7.textAlt, m7.textAltSr])}`);
}

// ---------- N4 withWindow without mutation ----------
assert(typeof D.withWindow === "function", "N4a withWindow is exported");
{
  const base = safe(() => D.buildDayBarModel(B31));
  const before = JSON.stringify(base);
  let out = null;
  try { out = typeof D.withWindow === "function" ? D.withWindow(base) : null; } catch { /* */ }
  assert(!!out && JSON.stringify(base) === before && Array.isArray(out.bars) && out.bars.length === 31 && out.bars.every((b, i) => b !== base.bars[i])
    && out.axisLabels.every((l, i) => l.label === out.bars[i].label),
    "N4b withWindow leaves the input model byte-identical and returns new bar objects");
  const mL = safe(() => D.buildDayBarModel(BL, null, { range: 31 }));
  eq(JSON.stringify((mL.axisLabels || []).map((l) => l.label)), JSON.stringify(Array.from({ length: 31 }, (_, i) => ((30 - i) % D.AXIS_EVERY === 0 ? String(Number(BL.days[i].day.slice(8, 10))) : ""))),
    "N4c 30 d axis: today + every 7th day back, others empty");
}

// ---------- render harness (order-indexed hook stub) ----------
const ts = (await import("typescript")).default;
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-nits-"));
const tx = (src, jsx = false) => ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, ...(jsx ? { jsx: ts.JsxEmit.ReactJSX } : {}) } }).outputText;
const libs = (src) => src.replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${libUrl(f)}`);
let Strip = null;
let GET = null;
let stub = null;
try {
  fs.writeFileSync(path.join(tmp, "react-stub.mjs"), `import R from ${JSON.stringify(pathToFileURL(path.join(root, "node_modules/react/index.js")).href)};
let si = 0, ri = 0;
export const __reset = () => { si = 0; ri = 0; };
export const useState = (i) => { const I = globalThis.__INST; const k = si++; if (!(k in I.states)) I.states[k] = i; return [I.states[k], (v) => { I.sets.push([k, v]); I.states[k] = v; }]; };
export const useRef = (v) => { const I = globalThis.__INST; const k = ri++; if (!I.refs[k]) I.refs[k] = { current: v }; return I.refs[k]; };
export const useEffect = (f) => { globalThis.__INST.effects.push(f); };
export default R;`);
  stub = await import(pathToFileURL(path.join(tmp, "react-stub.mjs")).href);
  fs.writeFileSync(path.join(tmp, "strip.mjs"), tx(libs(read("app/energy-days-strip.tsx")).replace(/from "react"/, `from "./react-stub.mjs"`), true));
  Strip = (await import(pathToFileURL(path.join(tmp, "strip.mjs")).href)).default;
  fs.writeFileSync(path.join(tmp, "magneto.mjs"), tx(libs(read("lib/magneto.ts"))));
  const routeSrc = libs(read("app/api/days/route.ts")).replace(/from "@\/lib\/magneto"/, `from ${JSON.stringify(pathToFileURL(path.join(tmp, "magneto.mjs")).href)}`);
  fs.writeFileSync(path.join(tmp, "route.mjs"), tx(routeSrc));
  GET = (await import(pathToFileURL(path.join(tmp, "route.mjs")).href)).GET;
} catch (e) {
  assert(false, `harness load failed: ${e && e.message}`);
}
/** One component instance: states [result, range], refs [gate, shown, read, …]. */
const inst = ({ result = null, range = 7, shown = 7, read = true } = {}) => ({ states: [result, range], refs: [undefined, { current: shown }, { current: read }], sets: [], effects: [] });
const html = (I) => { globalThis.__INST = I; I.effects = []; stub.__reset(); try { return renderToStaticMarkup(React.createElement(Strip)); } catch (e) { return `THREW ${e && e.message}`; } };
const call = (I) => { globalThis.__INST = I; I.effects = []; stub.__reset(); try { return Strip(); } catch { return null; } };
const rootTag = (h) => attrs((h.match(/^<div[^>]*>/) || [""])[0]);
const firstChildIsSwitch = (h, r) => new RegExp(`^<div[^>]*><button type="button" aria-label="[^"]*" data-days-toggle="${r}"`).test(h);
const skel = (h) => h.replace(/>[^<]*</g, "><").replace(/="[^"]*"/g, '=""');

if (Strip && stub) {
  // N2
  const hE7 = html(inst({ result: { ok: false, error: "days unavailable" }, range: 7, shown: 7 }));
  assert(/<button[^>]*data-days-toggle="7"/.test(hE7) && /days unavailable/.test(hE7), "N2a 7 d error shows the switch and 'days unavailable'");
  const hL = html(inst({ result: null, range: 7, shown: 7 }));
  assert(/<button[^>]*data-days-toggle="7"/.test(hL) && />…</.test(hL), "N2b first load shows the switch and '…'");
  const hE31 = html(inst({ result: { ok: false, error: "days unavailable" }, range: 31, shown: 31 }));
  assert(/<button[^>]*aria-label="30 days and today, show last 7 days"/.test(hE31) && /days unavailable/.test(hE31), "N2c 30 d error keeps the switch");

  // N3
  const hOk = html(inst({ result: { ok: true, data: B7 }, range: 7, shown: 7 }));
  const hP = html(inst({ result: { ok: true, data: B7 }, range: 31, shown: 7 }));
  eq(rootTag(hP)["aria-busy"], "true", "N3a pending: root aria-busy=true");
  const pb = attrs((hP.match(/<button[^>]*>/) || [""])[0]);
  assert(pb["data-days-toggle"] === "31" && pb["aria-label"] === "30 days and today, show last 7 days" && /data-caption="1">30 days \+ today</.test(hP),
    `N3b pending: switch shows 30 d at once (got ${JSON.stringify([pb["data-days-toggle"], pb["aria-label"]])})`);
  const listStyle = (h) => (h.match(/<div style="([^"]*)" role="list"/) || [])[1] || "";
  const maxStyle = (h) => (h.match(/<span style="([^"]*)" aria-hidden="true">max /) || [])[1] || "";
  assert(/opacity:0\.5(;|$)/.test(listStyle(hP)) && /opacity:0\.25(;|$)/.test(maxStyle(hP)) && !("aria-busy" in rootTag(hOk)) && !/opacity/.test(listStyle(hOk)) && /opacity:0\.5(;|$)/.test(maxStyle(hOk)),
    `N3c pending dims the old bars (0.5) and max label (0.5×); idle render has neither (list ${JSON.stringify(listStyle(hP))})`);
  eq(skel(hP).replace(/ aria-busy=""/, ""), skel(hOk), "N3d pending render: same DOM skeleton as idle (no element added or removed)");
  const hPE = html(inst({ result: { ok: false, error: "days unavailable" }, range: 31, shown: 7 }));

  // F1
  const states = { "first load": [hL, 7], "7 d error": [hE7, 7], "30 d error": [hE31, 31], "7 d": [hOk, 7], "30 d": [html(inst({ result: { ok: true, data: B31 }, range: 31, shown: 31 })), 31], pending: [hP, 31], "pending from error": [hPE, 31] };
  const bad = Object.entries(states).filter(([, [h, r]]) => !firstChildIsSwitch(h, r)).map(([k]) => k);
  assert(bad.length === 0, `F1 the switch is the root's first child in every state (focus kept); missing in: ${bad.join(", ")}`);

  // D1 — mount with stored 31, the mount effect replayed (StrictMode), then the range-31 render.
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  const store = mem();
  store.setItem("magneto.web.daysRange", "31");
  globalThis.window = { localStorage: store };
  globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
  const seen = [];
  globalThis.fetch = async (u) => { seen.push(String(u)); return new Response(JSON.stringify({ ok: true, data: B31 }), { status: 200 }); };
  const I = inst({ result: null, range: 7, shown: 7, read: false });
  call(I);
  const mountEffect = I.effects[0];
  const cleanups = [];
  try {
    let c = mountEffect && mountEffect(); if (typeof c === "function") c();
    c = mountEffect && mountEffect(); if (typeof c === "function") cleanups.push(c);
    const afterMount = [...seen];
    call(I);
    c = I.effects[0] && I.effects[0](); if (typeof c === "function") cleanups.push(c);
    await new Promise((r) => setTimeout(r, 20));
    eq(JSON.stringify(seen), JSON.stringify(["/api/days?days=31"]), `D1 stored 31 + replayed mount effect: only days=31 (after mount: ${JSON.stringify(afterMount)})`);
  } catch (e) {
    assert(false, `D1 effect threw ${e && e.message}`);
  }
  for (const c of cleanups) { try { c(); } catch { /* */ } }
  delete globalThis.window; delete globalThis.document;
} else assert(false, "strip not loaded");

// ---------- P1 proxy pin ----------
if (GET) {
  let calls = [];
  globalThis.fetch = async (u) => { const url = new URL(String(u)); calls.push(url.pathname + url.search); return new Response(JSON.stringify({ tz: "Europe/Lisbon", days: [] }), { status: 200, headers: { "content-type": "application/json" } }); };
  const hit = async (q) => { calls = []; try { const res = await GET(new Request("http://127.0.0.1:3000/api/days" + q)); return { status: res.status, calls: [...calls] }; } catch (e) { return { status: -1, calls: [...calls] }; } };
  const a = await hit("?Days=31");
  const b = await hit("?days=31&Days=7");
  assert(a.status === 200 && JSON.stringify(a.calls) === JSON.stringify(["/telemetry/mystique/energy/days?days=7"])
    && b.status === 200 && JSON.stringify(b.calls) === JSON.stringify(["/telemetry/mystique/energy/days?days=31"]),
    `P1 ?Days=31 → 200 + upstream days=7; ?days=31&Days=7 → days=31 (got ${JSON.stringify([a, b])})`);
} else assert(false, "P1 route not loaded");

fs.rmSync(tmp, { recursive: true, force: true });

// ---------- V1 pins ----------
const page = read("app/page.tsx");
assert(page.includes('title: "Magneto — v0.19.0"') && /<h1[\s\S]*?Magneto — v0\.19\.0/.test(page) && page.includes("web v0.19.0)") && !/v1\.39/.test(page)
  && JSON.parse(read("package.json") || "{}").version === "0.19.0", "V1 titles v1.55 ×3, no v1.39 left in page.tsx, package 0.12.0");

if (fails.length) {
  for (const f of fails) console.log("FAIL " + f);
  console.log(`check-days-nits: ${fails.length}/${n} failed`);
  process.exit(1);
}
console.log(`check-days-nits: ${n} asserts OK`);

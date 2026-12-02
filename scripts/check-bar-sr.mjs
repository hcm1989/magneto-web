/**
 * CI: v1.09 bar tooltips read once. Every energy-strip bar (hours + week) keeps its hover tooltip
 * (title === model tooltip) and has NO aria-label, so Chrome computes the name from title and no
 * duplicate description (main 6a22a91 exposed name=aria-label + description=title, same words).
 * No bar gains a tabindex. Golden: scripts/fixtures/bar-sr-golden.json (visible text, tooltips,
 * group label, describedby text, sr-only text) recorded at main 6a22a91 with GEN=1 — must not move.
 * REAL lib/hours.mjs + lib/days.mjs + REAL rendered client strips. Named FAILs, never a crash.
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
const dec = (v) => v.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const H = await import(pathToFileURL(path.join(root, "lib/hours.mjs")).href);
const D = await import(pathToFileURL(path.join(root, "lib/days.mjs")).href);

// hours: normal, partial (wh>0), gap, in-progress, future; DST fall-back + spring-forward days
const HDAYS = ["2026-10-15", "2026-10-25", "2027-03-28"];
const hbody = (day) => ({ tz: "Europe/Lisbon", today: { day, buckets: H.listHourStarts(day, "Europe/Lisbon").slice(0, 13).map((s, i) => ({ start: s, kwh: [0.1, 0.9, 0.8, 0.04, 0.3, 0.2, 0.1, 0.2, 0, 0.7, 1.2, 0.4, 0.3][i], wh: [90, 900, 800, 40, 300, 200, 80, 150, 0, 700, 1240, 420, 260][i], partial: i === 8 || i === 5, in_progress: i === 12 })) } });
// week: normal, null gap, partial, today/in-progress, DST day
const DST = { "2026-10-25": 25, "2027-03-28": 23 };
const iso = (t, k) => new Date(Date.parse(t + "T12:00:00Z") - k * 86400000).toISOString().slice(0, 10);
const WH = [8400, null, 12400, 9100, 10350, 7600, 3200];
const week = (end, todayFlag = true) => ({ tz: "Europe/Lisbon", days: [6, 5, 4, 3, 2, 1, 0].map((k, i) => { const d = iso(end, k); const wh = WH[i]; return { day: d, wh, kwh: wh == null ? null : Math.round(wh / 100) / 10, partial: wh == null || i === 3, dst_hours: DST[d] || 24, today: todayFlag && k === 0, in_progress: todayFlag && k === 0 }; }) });
const WSC = { W1: week("2026-10-16"), W2: week("2026-10-27"), W3: week("2027-03-30"), W5: week("2026-10-16", false) };

const ts = (await import("typescript")).default;
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-barsr-"));
const html = {};
const tx = (src) => ts.transpileModule(src.replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href)}`), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
try {
  fs.writeFileSync(path.join(tmp, "react-stub.mjs"), `import R from ${JSON.stringify(pathToFileURL(path.join(root, "node_modules/react/index.js")).href)};
export const useState = (i) => [globalThis.__WEEK_RESULT !== undefined ? globalThis.__WEEK_RESULT : i, () => {}];
export const useEffect = () => {};
export const useRef = (v) => ({ current: v });
export default R;`);
  fs.writeFileSync(path.join(tmp, "hours.mjs"), tx(read("app/energy-hours-strip.tsx")));
  fs.writeFileSync(path.join(tmp, "days.mjs"), tx(read("app/energy-days-strip.tsx").replace(/from "react"/, `from "./react-stub.mjs"`)));
  const Hs = (await import(pathToFileURL(path.join(tmp, "hours.mjs")).href)).default;
  const Ds = (await import(pathToFileURL(path.join(tmp, "days.mjs")).href)).default;
  for (const d of HDAYS) html["H " + d] = renderToStaticMarkup(React.createElement(Hs, { hours: { ok: true, data: hbody(d) } }));
  for (const [k, b] of Object.entries(WSC)) { globalThis.__WEEK_RESULT = { ok: true, data: b }; html[k] = renderToStaticMarkup(React.createElement(Ds)); }
} catch (e) {
  assert(false, `render failed: ${e && e.message}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], dec(m[2])]));
const visible = (h) => dec(h.replace(/<p style="[^"]*clip[^"]*"[^>]*>.*?<\/p>|<span[^>]*id="[^"]*desc[^"]*"[^>]*>.*?<\/span>/g, "").replace(/<[^>]*>/g, "|")).split("|").map((s) => s.trim()).filter(Boolean);
function core(h) {
  const g = attrs(h.match(/^<div[^>]*>/)?.[0] || "");
  const bars = [...h.matchAll(/<div[^>]*role="listitem"[^>]*>/g)].map((m) => attrs(m[0]));
  const descId = g["aria-describedby"] || "";
  const desc = descId ? dec((h.match(new RegExp(`id="${descId}"[^>]*>([^<]*)<`)) || [])[1] || "") : null;
  return { group: g["aria-label"] || null, describedby: descId, desc, tooltips: bars.map((b) => b.title ?? null), srText: [...h.matchAll(/<p style="[^"]*">([^<]*)<\/p>/g)].map((m) => dec(m[1])), visible: visible(h) };
}

// T1 — every bar: title present === model tooltip, no aria-label, no tabindex / focusable role
for (const [k, h] of Object.entries(html)) {
  const bars = [...h.matchAll(/<div[^>]*role="listitem"[^>]*>/g)].map((m) => attrs(m[0]));
  assert(bars.length >= 7, `T1 ${k}: bars rendered (${bars.length})`);
  bars.forEach((b, i) => {
    assert(typeof b.title === "string" && b.title.length > 0, `T1 ${k} bar ${i}: keeps title tooltip`);
    assert(!("aria-label" in b), `T1 ${k} bar ${i}: no aria-label (would double-read with title)`);
    assert(!("aria-labelledby" in b) && !("aria-describedby" in b), `T1 ${k} bar ${i}: no other name/description source`);
    assert(!("tabindex" in b), `T1 ${k} bar ${i}: no new Tab stop`);
  });
  const g = attrs(h.match(/^<div[^>]*>/)?.[0] || "");
  eq(g.role, "group", `T1 ${k}: group role kept`);
  assert(!!g["aria-label"] && !!g["aria-describedby"], `T1 ${k}: group label + describedby kept`);
  assert(!/tabindex=/.test(h), `T1 ${k}: no tabindex anywhere in strip`);
}

// T2 — bar-state coverage (the listening script's bar types)
const allTips = Object.values(html).flatMap((h) => core(h).tooltips).join("\n");
for (const [label, re] of [["normal hour", /^\d\d:00–\d\d:00 · [\d.]+ (Wh|kWh)$/m], ["partial hour", / · partial$/m], ["gap hour", /no data|gap/i], ["in-progress hour", /so far/], ["future hour", / · later today$/m], ["DST hour", /\(\+0[01]:00\)/], ["today day", / · today · /], ["DST day", /25 h|23 h|clock/i]])
  assert(re.test(allTips), `T2 tooltip coverage: ${label}`);

// T3 — golden against main 6a22a91: visible text, tooltips, group text unchanged
const GF = path.join(root, "scripts/fixtures/bar-sr-golden.json");
const got = Object.fromEntries(Object.entries(html).map(([k, h]) => [k, core(h)]));
if (process.env.GEN === "1") { fs.writeFileSync(GF, JSON.stringify({ recordedAt: "6a22a91", scenarios: got }, null, 1) + "\n"); console.log("GEN: wrote", GF); }
const G = JSON.parse(read("scripts/fixtures/bar-sr-golden.json") || "{}");
eq(G.recordedAt, "6a22a91", "T3 golden recorded at main 6a22a91");
for (const [k, c] of Object.entries(got)) {
  const w = (G.scenarios || {})[k];
  assert(!!w, `T3 ${k}: golden present`);
  if (!w) continue;
  for (const f of ["group", "describedby", "desc", "tooltips", "srText", "visible"]) eq(JSON.stringify(c[f]), JSON.stringify(w[f]), `T3 ${k} ${f} === main`);
}

// T4 — source pins: both strips drop aria-label on bars; title kept; no tick / refresh hook
for (const f of ["app/energy-hours-strip.tsx", "app/energy-days-strip.tsx"]) {
  const s = read(f);
  assert(/title=\{b\.tooltip\}/.test(s), `T4 ${f}: title={b.tooltip}`);
  assert(!/aria-label=\{b\.tooltip\}/.test(s), `T4 ${f}: no aria-label={b.tooltip}`);
  assert(!/tabIndex/.test(s), `T4 ${f}: no tabIndex`);
  assert(!/magneto-refresh|setInterval\([^)]*12/.test(s), `T4 ${f}: no 12 s tick / magneto-refresh hook`);
}
const page = read("app/page.tsx");
assert(page.includes('title: "Magneto — v0.20.0"') && page.includes("web v0.20.0)"), "T4 page titles v1.55");
eq(JSON.parse(read("package.json")).version, "0.20.0", "T4 package version stays 0.12.0");

if (fails.length) { for (const f of fails) console.log("FAIL", f); console.log(`check-bar-sr: ${fails.length} of ${n} asserts FAILED`); process.exit(1); }
console.log(`check-bar-sr: ${n} asserts OK`);

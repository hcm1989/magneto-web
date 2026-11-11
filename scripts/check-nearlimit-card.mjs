#!/usr/bin/env node
/**
 * CI: v1.25 near-limit line on the Mystique power card (web).
 *  - Golden: the shared scripts/fixtures/nearlimit-card-golden.json (generated from lib/nearlimit.mjs
 *    at e64db7f, also committed in magneto-desktop) replayed through the REAL stepNear/buildNearTokens.
 *  - lib/nearlimit.mjs sha-pinned (unchanged).
 *  - Behaviour (fail-on-main): the REAL app/near-limit-card-line.tsx (transpiled with the repo's
 *    typescript) rendered with react-dom/server after the REAL banner store publishes a state.
 *  - Wiring: banner publishes, card line under €/h and above the peak line; no fetch / timer /
 *    12 s tick / magneto-refresh; not a live region; ▲ aria-hidden; never red.
 * Named FAILs, never a crash.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fails = [];
function assert(cond, msg) { n++; if (!cond) { fails.push(msg); console.error("FAIL:", msg); } }
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

// --- nearlimit.mjs unchanged + shared golden ---
const NL_SHA = "30f257ca8c7fff7580ac09ce98521c4ef83d2053719cc37cf2e2d8037ac19dca";
assert(sha(read("lib/nearlimit.mjs")) === NL_SHA, "lib/nearlimit.mjs byte-identical to e64db7f");
let G = null;
try { G = JSON.parse(read("scripts/fixtures/nearlimit-card-golden.json")); } catch {}
assert(!!G && G.nearlimit_mjs_sha256 === NL_SHA && G.sequences.length >= 12, "shared golden present, from the pinned nearlimit.mjs, >= 12 sequences");
let M = null;
try { M = await import(pathToFileURL(path.join(root, "lib/nearlimit.mjs")).href); } catch {}
if (G && M) {
  for (const [k, v] of Object.entries(G.constants)) assert(M[k] === v, `constant ${k} = ${v}`);
  for (const s of G.sequences) {
    let st = null;
    s.polls.forEach((p, i) => {
      st = M.stepNear(st, p.input);
      const got = { raised: st.raised, by: st.by, text: M.buildNearTokens(st).map((t) => t.text).join("") };
      assert(JSON.stringify(got) === JSON.stringify(p.expect), `golden ${s.name}#${i}: got ${JSON.stringify(got)}`);
    });
  }
}

// --- Behaviour: render the REAL card line ---
const require = createRequire(path.join(root, "package.json"));
let render = null;
try {
  const ts = require("typescript");
  const srcTsx = read("app/near-limit-card-line.tsx");
  if (srcTsx) {
    const js = ts.transpileModule(srcTsx, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText
      .replace(/^"use client";?/m, "")
      .replace(/"@\/lib\/([\w-]+\.mjs)"/g, (_m, f) => JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href));
    const dir = path.join(root, "node_modules/.cache/check-nearlimit-card");
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `line-${process.pid}.mjs`);
    fs.writeFileSync(file, js);
    const Line = (await import(pathToFileURL(file).href)).default;
    const React = require("react");
    const { renderToStaticMarkup } = require("react-dom/server");
    render = (muted) => renderToStaticMarkup(React.createElement(Line, { muted }));
  }
} catch (e) { console.error("render setup:", e && e.message); }
let bus = null;
try { bus = await import(pathToFileURL(path.join(root, "lib/near-bus.mjs")).href); } catch {}
const textOf = (html) => html.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");
assert(!!render && !!bus, "card line component + near-bus load");
// Missing pieces (main) fall back to inert stubs so the BEHAVIOUR asserts below still run and fail by name.
if (!render) render = () => "";
if (!bus) bus = { publishNear() {}, subscribeNear: () => () => {}, getNear: () => ({ near: null, mystiqueOffline: false }) };
if (M) {
  const T0 = 1_760_000_000;
  const run = (t0, dur, w) => { const o = []; for (let t = 0; t <= dur; t += 2) o.push([t0 + t, w]); return o; };
  const raised = M.stepNear(null, { power_ok: true, now_w: 3260, samples: run(T0, 40, 3260), v_ok: false, i_ok: false });
  const want = M.buildNearTokens(raised).map((t) => t.text).join("");
  assert(render(false) === "", "nothing published → no card line");
  bus.publishNear(raised, false);
  const html = render(false);
  assert(html.includes('data-near-card="1"'), "raised → card line present on the power card");
  assert(textOf(html) === "▲" + want, `card text = banner tokens: ${JSON.stringify(textOf(html))}`);
  assert(/<span aria-hidden="true"[^>]*>▲<\/span>/.test(html), "▲ is aria-hidden");
  assert(!/aria-live|role=/.test(html), "card line is not a live region (banner announces)");
  const amber = [...html.matchAll(/<span style="color:#f0d78c">([^<]*)<\/span>/g)].map((m) => m[1]);
  assert(amber.length === 1 && amber[0] === "3.3 kW", "only the number is amber: " + JSON.stringify(amber));
  assert(/border-left:2px solid #f0d78c/.test(html), "amber left rule");
  assert(!/#ef4444|red/i.test(html), "never red");
  assert(render(true) === "", "power stale (muted) → hidden");
  bus.publishNear(raised, true);
  assert(render(false) === "", "Mystique offline → hidden");
  const latched = M.stepNear(null, { power_ok: true, now_w: 2900, samples: [...run(T0, 12, 3300), ...run(T0 + 14, 30, 2900)], v_ok: false, i_ok: false });
  bus.publishNear(latched, false);
  assert(textOf(render(false)) === "▲Near limit 2.9 kW of 3.45 kVA", "latched 2900 W → still shown (hysteresis)");
  bus.publishNear(M.createNearState(), false);
  assert(render(false) === "", "not raised → hidden");
  bus.publishNear(null, false);
  assert(render(false) === "", "null → hidden (no fallback)");
  let calls = 0;
  const un = bus.subscribeNear(() => calls++);
  bus.publishNear(raised, false); un(); bus.publishNear(null, false);
  assert(calls === 1, "subscribe notifies on publish, unsubscribe stops it");
}

// --- Wiring ---
const page = read("app/page.tsx");
const cs = page.indexOf("<h2 style={label}>Mystique power</h2>");
const card = cs >= 0 ? page.slice(cs, page.indexOf("</section>", cs)) : "";
assert(page.includes('import NearLimitCardLine from "./near-limit-card-line"'), "page imports NearLimitCardLine");
const at = card.indexOf("<NearLimitCardLine muted={!power.ok} />");
assert(at > card.indexOf("formatPowerEurPerHour(") && at < card.indexOf("<PowerPeakLine") && card.indexOf("formatPowerEurPerHour(") > 0, "card line inside the power card, below €/h, above the peak line, muted = !power.ok");
const comp = read("app/near-limit-card-line.tsx");
const busSrc = read("lib/near-bus.mjs");
for (const [name, src] of [["card line", comp], ["near-bus", busSrc]]) {
  assert(src.length > 0 && !/fetch\(|setTimeout|setInterval|magneto-refresh|AutoRefresh|innerHTML|dangerouslySetInnerHTML/.test(src), `${name}: no fetch / timer / 12 s tick / magneto-refresh / innerHTML`);
}
assert(comp.startsWith('"use client"') && comp.includes("useSyncExternalStore(subscribeNear, getNear, getNear)"), "client component reads the store");
const banner = read("app/offline-banner.tsx");
assert(/useEffect\(\(\) => \{\s*publishNear\(near, mystiqueOffline\);\s*\}, \[near, mystiqueOffline\]\);/.test(banner), "banner publishes its near state + mystiqueOffline");
assert((banner.match(/fetch\(/g) || []).length === 2, "banner still makes only its two fetches (/api/offline, /api/near-limit)");
assert(!read("app/auto-refresh.tsx").toLowerCase().includes("near"), "12 s AutoRefresh knows nothing about near-limit");
assert(read(".github/workflows/ci.yml").includes("node scripts/check-nearlimit-card.mjs"), "CI runs check-nearlimit-card");
assert(page.includes('title: "Magneto — v0.15.0"') && page.includes("web v0.15.0)"), "titles v1.55");
const pkg = JSON.parse(read("package.json") || "{}");
assert(pkg.version === "0.15.0" && Object.keys(pkg.dependencies || {}).length === 3, "package 0.12.0, no new deps");

if (fails.length) { console.error(`check-nearlimit-card: ${fails.length} of ${n} asserts FAILED`); process.exit(1); }
console.log(`OK check-nearlimit-card.mjs (${n} asserts)`);

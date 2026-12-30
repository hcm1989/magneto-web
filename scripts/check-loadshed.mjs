#!/usr/bin/env node
/**
 * CI: v0.99 read-only load-shed DRY-RUN line. Wiring + REAL lib/loadshed.mjs model (state-to-text for
 * every snapshot state incl. all held reasons, would_restore Kn only, stale / offline / 401 / 503),
 * cadence on the REAL controller with a fake clock (own 5 s chain, never the 12 s tick),
 * no-command-path grep, no-red. Failures are collected (named FAIL lines), never a crash.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
let n = 0;
const fails = [];
function assert(cond, msg) {
  n++;
  if (!cond) {
    fails.push(msg);
    console.error("FAIL:", msg);
  }
}
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// --- Wiring ---
const page = read("app/page.tsx");
const lib = read("lib/loadshed.mjs");
const libCode = strip(lib);
const comp = read("app/sentinel-loadshed-line.tsx");
const route = read("app/api/loadshed/route.ts");
const mag = read("lib/magneto.ts");
const ar = read("app/auto-refresh.tsx");
const pkg = JSON.parse(read("package.json") || "{}");
assert(page.includes('title: "Magneto — v0.38.0"') && /<h1[\s\S]*?Magneto — v0\.38\.0/.test(page) && page.includes("web v0.38.0)"), "titles v1.55");
assert(pkg.version === "0.38.0", "package version unchanged 0.12.0");
assert(JSON.stringify(pkg.dependencies) === JSON.stringify({ next: "^15.0.0", react: "^19.0.0", "react-dom": "^19.0.0" }) && Object.keys(pkg.devDependencies || {}).length === 4, "no new deps");
assert(lib.length > 0, "lib/loadshed.mjs exists");
assert(/<SentinelInputsLine \/>\s*(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?<SentinelLoadshedLine \/>\s*(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?(?:<SentinelLoadshedSummaryLine \/>\s*)?(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?(?:<SentinelLoadshedTableDisclosure \/>\s*)?(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?(?:<SentinelLoadshedActiveDisclosure \/>\s*)?(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?(?:<SentinelLoadshedTriggerDisclosure \/>\s*)?(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?<div className="mg-grid">/.test(page), "placement: directly under the v0.93 Inputs line in the Sentinel group");
assert(/<MgGroup label="Sentinel"[^>]*>[\s\S]{0,300}<SentinelLoadshedLine \/>/.test(page), "inside the Sentinel group");
assert(/createLoadshedController\(\{[\s\S]*?fetch\("\/api\/loadshed", \{ cache: "no-store" \}\)/.test(comp), "component runs the controller on GET /api/loadshed");
assert(/fetchLoadshedDryrun\(\)/.test(route) && /export async function GET\(\)/.test(route) && !/export async function (POST|PUT|PATCH|DELETE)/.test(route), "/api/loadshed is GET-only");
const fld = mag.slice(mag.indexOf("export async function fetchLoadshedDryrun"));
assert(mag.includes("export async function fetchLoadshedDryrun") && fld.includes('bearerFetch("/loadshed/dryrun")'), "reads the existing GET /loadshed/dryrun only");
assert(!/inputs|loadshed|Loadshed/.test(ar) && !/router\.refresh|AutoRefresh|auto-refresh|magneto-refresh|AUTO_REFRESH|12_?000/.test(strip(comp) + libCode), "never hooks the 12 s tick / magneto-refresh");
// no-command-path grep (new files + the new fetch)
const cmdSrc = libCode + strip(comp) + strip(route) + fld.slice(0, 1200);
assert(lib.length > 0 && !/method:\s*["'](POST|PUT|PATCH|DELETE)["']|\.post\(|\.put\(|relay\/|\/set\b|relay\/\+\/set|publish\(|ENABLE_RELAYS/i.test(cmdSrc), "no-command-path: no POST/PUT, no relay/+/set, no publish");
assert(comp.length > 0 && !/<button|onClick|onKeyDown|role=["'](button|switch|checkbox)|type=["']checkbox|<input|<a\s|href=|cursor:\s*["']?pointer|tabIndex/i.test(comp), "nothing actionable-looking (no button/toggle/link/pointer)");
assert(!/dangerouslySetInnerHTML/.test(comp), "component: no dangerouslySetInnerHTML");

let M = null;
try { M = await import(pathToFileURL(path.join(root, "lib/loadshed.mjs")).href); } catch {}
// --- Model: state -> text (REAL code) ---
const has = !!(M && M.stepLoadshed && M.buildLoadshedLine && M.describe);
assert(has, "model loads (stepLoadshed / buildLoadshedLine / describe)");
const P = "Load-shed (dry run) · ";
const B = (x = {}) => ({ mode: "dryrun", config_error: null, table_n: 3, gate: "ok", raised: false, by: null, value: null, would_shed: [], sheds_last_hour: 0, dryrun: true, ...x });
const ok = (b) => ({ ok: true, body: b });
const T = (inp, prev = null, now = 0) => (has ? M.buildLoadshedLine(M.stepLoadshed(prev, inp, now), now) : { text: "", tokens: [], greyed: false });
const S = (inp, prev = null, now = 0) => (has ? M.stepLoadshed(prev, inp, now) : null);
const cases = [
  ["off", B({ mode: "off", gate: "off" }), "off (MAGNETO_LOADSHED off)"],
  ["off bad_mode", B({ mode: "off", config_error: "bad_mode", gate: "off" }), "off (MAGNETO_LOADSHED not off/dryrun)"],
  ["boot", B({ gate: "boot" }), "starting …"],
  ["no_table", B({ gate: "no_table", table_n: 0 }), "held: no priority table"],
  ["bad_table", B({ gate: "no_table", table_n: 0, config_error: "bad_table" }), "held: priority table invalid"],
  ["link_down", B({ gate: "link_down" }), "held: MQTT link down"],
  ["sabretooth_offline", B({ gate: "sabretooth_offline" }), "held: Sabretooth offline or inputs missing"],
  ["mode_manual", B({ gate: "mode_manual" }), "held: Sentinel in manual"],
  ["mode_unknown", B({ gate: "mode_unknown" }), "held: Sentinel mode unknown"],
  ["power_stale", B({ gate: "power_stale" }), "held: Mystique power stale"],
  ["flap_cap (inferred raised && sheds_last_hour >= 6)", B({ raised: true, by: "W", value: 3300, would_shed: ["k3"], sheds_last_hour: 6 }), "held: hourly cap (6) reached"],
  ["unknown gate", B({ gate: "zz_new" }), "held: zz_new"],
  ["ready", B(), "ready · nothing would shed"],
  ["would_shed", B({ raised: true, by: "W", value: 3240.4, would_shed: ["k3", "k5"], sheds_last_hour: 2 }), "would shed K3, K5 · by W 3,240 W · 2 this hour"],
  ["would_shed null value", B({ raised: true, by: "W", value: null, would_shed: ["k3"], sheds_last_hour: 1 }), "would shed K3 · by W — · 1 this hour"],
];
for (const [name, b, want] of cases) {
  const got = T(ok(b)).text;
  assert(got === P + want, `state-to-text ${name}: ${JSON.stringify(got)}`);
}
assert(T(ok(B({ raised: false, would_shed: ["k3"], sheds_last_hour: 6 }))).text === P + "would shed K3 · by W — · 6 this hour", "flap_cap only when raised");
// would_restore: Kn only (Benje: no 'by W', no unit, no number)
const s1 = S(ok(B({ raised: true, by: "W", value: 3300, would_shed: ["k3", "k5"], sheds_last_hour: 2 })), null, 0);
const s2 = S(ok(B({ would_shed: ["k3"], sheds_last_hour: 2 })), s1, 5000);
const r = has ? M.buildLoadshedLine(s2, 5000).text : "";
assert(r === P + "would restore K5", "would_restore shows Kn only: " + JSON.stringify(r));
assert(!/by W|\d+\s*W|this hour|\d/.test(r.replace(P, "").replace(/K\d/g, "")), "would_restore: no by W / unit / number");
const s3 = S(ok(B({ would_shed: ["k3"], sheds_last_hour: 2 })), s2, 30000);
assert(has && M.buildLoadshedLine(s3, 30000).text === P + "would restore K5", "would_restore held while same state < 30 s");
const s4 = S(ok(B({ would_shed: ["k3"], sheds_last_hour: 2 })), s3, 35000);
assert(has && M.buildLoadshedLine(s4, 35000).text === P + "would shed K3 · by W — · 2 this hour", "would_restore gone after 30 s");
const s5 = S(ok(B({ gate: "power_stale", would_shed: ["k3"] })), s2, 10000);
assert(has && M.buildLoadshedLine(s5, 10000).text === P + "held: Mystique power stale", "would_restore gone on next state change");
const sb = S(ok(B({ gate: "boot", would_shed: [] })), s1, 5000);
const sb2 = S(ok(B({ would_shed: [] })), sb, 10000);
assert(has && M.buildLoadshedLine(sb2, 10000).text === P + "ready · nothing would shed", "engine rebuild (boot) is never a restore");
const so = S(ok(B({ mode: "off", gate: "off", would_shed: [] })), s1, 5000);
assert(has && M.buildLoadshedLine(so, 5000).text === P + "off (MAGNETO_LOADSHED off)", "dryrun -> off is never a restore");
// transport states
assert(T({ ok: false, kind: "offline" }).text === P + "unavailable (Magneto API offline)", "offline text");
assert(T({ ok: false, kind: "unauthorized" }).text === P + "unavailable (unauthorized — check MAGNETO_API_TOKEN)", "401 text");
assert(T({ ok: false, kind: "waiting" }).text === P + "waiting (API 503)", "503 text");
assert(T({ ok: false, kind: "token" }).text === P + "unavailable (API token not configured)", "500 / no token text");
assert(T({ ok: false, kind: "offline" }).greyed && T({ ok: false, kind: "unauthorized" }).greyed, "transport states greyed");
const g0 = S(ok(B()), null, 0);
const e1 = S({ ok: false, kind: "offline" }, g0, 10000);
assert(has && M.buildLoadshedLine(e1, 10000).text === P + "ready · nothing would shed" && !M.buildLoadshedLine(e1, 10000).greyed, "blip <= 15 s keeps last line");
const e2 = S({ ok: false, kind: "offline" }, e1, 23000);
const st2 = has ? M.buildLoadshedLine(e2, 23000) : { text: "", greyed: false };
assert(st2.text === P + "ready · nothing would shed · last update 23 s ago" && st2.greyed, "stale: last known + age, greyed: " + JSON.stringify(st2.text));
const e3 = S({ ok: false, kind: "offline" }, e2, 61000);
assert(has && M.buildLoadshedLine(e3, 61000).text === P + "unavailable (Magneto API offline)", "offline after 60 s");
assert(has && M.buildLoadshedLine(S({ ok: false, kind: "unauthorized" }, g0, 5000), 5000).text === P + "unavailable (unauthorized — check MAGNETO_API_TOKEN)", "401 replaces at once");
assert(has && M.buildLoadshedLine(S(ok(B()), e3, 66000), 66000).text === P + "ready · nothing would shed", "recovers");
assert(has && M.buildLoadshedLine(null, 0).text === "Load-shed (dry run) …", "initial placeholder labelled dry run");
// every rendered string is labelled dry run
const all = cases.map(([, b]) => T(ok(b))).concat([T({ ok: false, kind: "offline" }), st2]);
assert(all.every((l) => l.text.startsWith("Load-shed (dry run)") && l.tokens.length > 0 && l.tokens[0].text.startsWith("Load-shed (dry run)")), "always labelled 'dry run'");
// no-red: colours are the two greys only
const cols = has ? all.flatMap((l) => l.tokens.map((t) => M.tokenColor(t))) : [];
assert(cols.length > 0 && cols.every((c) => c === "#e5e7eb" || c === "#9ca3af"), "no red: greys only " + [...new Set(cols)].join());
assert(!/#ef4444|#f0a8a8|#f0d78c|#dc2626|#f59e0b|C_RED|C_AMBER|"red"|amber/i.test(libCode), "no-red: no red/amber in source");
assert(has && M.LOADSHED_POLL_MS === 5000, "own 5 s chain constant");

// --- Cadence (REAL controller, fake clock) ---
function fakeClock() {
  let now = 0, seq = 0;
  const q = new Map();
  return {
    now: () => now,
    setTimeoutFn: (fn, ms) => { const id = ++seq; q.set(id, { fn, at: now + ms }); return id; },
    clearTimeoutFn: (id) => { q.delete(id); },
    async advance(ms) {
      const end = now + ms;
      for (;;) {
        let next = null;
        for (const [id, e] of q) if (e.at <= end && (!next || e.at < next[1].at)) next = [id, e];
        if (!next) break;
        q.delete(next[0]); now = next[1].at;
        await next[1].fn();
        for (let k = 0; k < 10; k++) await Promise.resolve();
      }
      now = end;
    },
  };
}
const flushQ = async () => { for (let k = 0; k < 20; k++) await Promise.resolve(); };
if (M && M.createLoadshedController) {
  const clk = fakeClock();
  const ls = [];
  const doc = { hidden: false, addEventListener(_, f) { ls.push(f); }, removeEventListener(_, f) { const k = ls.indexOf(f); if (k >= 0) ls.splice(k, 1); } };
  const at = [];
  let last = null;
  const c = M.createLoadshedController({
    fetchFn: async () => { at.push(clk.now()); return ok(B()); },
    onLine: (l) => { last = l; },
    doc, setTimeoutFn: clk.setTimeoutFn, clearTimeoutFn: clk.clearTimeoutFn, nowFn: clk.now,
  });
  await c.start();
  assert(at.join() === "0" && !!last && last.text === P + "ready · nothing would shed", "cadence: fetch + render at start");
  await clk.advance(5000);
  assert(at.join() === "0,5000", "cadence: 5 s: " + at.join());
  await clk.advance(5000);
  assert(at.join() === "0,5000,10000", "cadence: 10 s: " + at.join());
  await clk.advance(2000);
  assert(at.length === 3, "cadence: nothing at the 12 s tick");
  await clk.advance(3000);
  assert(at.join() === "0,5000,10000,15000", "cadence: 15 s");
  doc.hidden = true;
  await clk.advance(20000);
  assert(at.length === 4, "cadence: paused while hidden");
  doc.hidden = false;
  for (const f of ls.slice()) f();
  await flushQ();
  assert(at.length === 5, "cadence: one fetch on visible");
  c.stop();
  await clk.advance(20000);
  assert(at.length === 5, "cadence: stop clears the chain");
} else {
  assert(false, "cadence: controller exists");
}

console.log(`check-loadshed: ${n - fails.length}/${n} passed`);
if (fails.length) process.exit(1);

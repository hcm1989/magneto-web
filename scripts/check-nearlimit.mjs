#!/usr/bin/env node
/**
 * CI: v0.92 calm near-limit warning — wiring + REAL lib/nearlimit.mjs model (10 s hold, 9.9 s
 * does not warn, gap ≤ 6 s, 2760 W / 60 s clear, S = V·I fallback, stale → cleared) + cadence on
 * the REAL lib/offline.mjs controller (same 30 s poll, never 12 s). Display only.
 * Failures are collected (named FAIL lines) so a run on main reports behaviour, not a crash.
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

// --- Wiring ---
const page = read("app/page.tsx");
const lib = read("lib/nearlimit.mjs");
const off = read("lib/offline.mjs");
const mag = read("lib/magneto.ts");
const pkg = JSON.parse(read("package.json") || "{}");
assert(/Magneto — v0\.92/.test(page) && page.includes("web v0.92"), "title v0.92");
assert(pkg.version === "0.12.0", "package version unchanged 0.12.0");
assert(lib.length > 0, "lib/nearlimit.mjs exists");
assert(/import \{[^}]*withNearLimit[^}]*\} from "\.\/nearlimit\.mjs"/.test(off), "offline.mjs imports the near-limit model");
assert(/stepNear\(near, input && input\.ok === true \? input\.near : null\)/.test(off), "controller steps near-limit on the same poll");
assert(/withNearLimit\(buildOfflineLine\(state\), near, state\.mystique\.offline\)/.test(off), "banner line joins near-limit (offline first)");
assert(off.includes('"aria-label": "Device status"'), "banner labelled 'Device status'");
assert((off.match(/setTimeoutFn\(/g) || []).length === 1, "still exactly one timer in the banner controller");
assert(!/setTimeout|setInterval/.test(lib), "model has no timer of its own");
assert(/const \[ing, st, near\] = await Promise\.all\(\[[\s\S]*?fetchNearLimitInput\(\),/.test(mag), "fetchOfflineStatus fetches near-limit inputs in the same Promise.all");
assert(["/telemetry/mystique/power\"", "/telemetry/mystique/power/history\"", "/telemetry/mystique/voltage\"", "/telemetry/mystique/current\""].every((r) => mag.includes('bearerFetch("' + r)), "near-limit uses existing routes only");
assert(/if \(res\.status !== 200\) return null;/.test(mag) && /power_ok: p != null/.test(mag), "power_ok only on a 200 (504 stale → false)");
assert(/return \{ ok: true, live_age_s, sabretooth_status, near \};/.test(mag), "/api/offline body carries near");
assert(!/method:\s*"(POST|PUT|PATCH|DELETE)"/i.test(lib + off) && !/sentinel|relay|shed/i.test(lib.replace(/^\/\*\*.*\*\/$/m, "")), "display only: no writes, no relays, no Sentinel, no shedding");
assert(!/#ef4444|"red"|C_RED/.test(lib), "never red");
const ccIdx = page.indexOf('id="cockpit-cards"');
const obIdx = page.indexOf("<OfflineBanner />");
assert(obIdx > 0 && ccIdx > obIdx, "banner stays outside #cockpit-cards (silent mode never desaturates it)");

// --- Model (real code) ---
let M = null;
let O = null;
try { M = await import(pathToFileURL(path.join(root, "lib/nearlimit.mjs")).href); } catch {}
try { O = await import(pathToFileURL(path.join(root, "lib/offline.mjs")).href); } catch {}
const has = !!(M && M.scanPower && M.stepNear && M.withNearLimit);
assert(has, "model loads");
const scan = (s) => (has ? M.scanPower(s) : { raised: false, w: null, heldS: null });
const step = (p, i) => (has ? M.stepNear(p, i) : { raised: false, by: null });
const toks = (st) => (has ? M.buildNearTokens(st) : []);
const text = (st) => toks(st).map((t) => t.text).join("");
const ser = (t0, ts, w) => ts.map((t) => [t0 + t, w]);
const run = (t0, dur, step2, w) => { const o = []; for (let t = 0; t <= dur + 1e-9; t += step2) o.push([t0 + t, w]); return o; };

assert(has && M.CONTRACTED_VA === 3450 && M.WARN_W === 3105 && M.CLEAR_W === 2760, "constants 3450 / 3105 / 2760");
assert(has && M.HOLD_S === 10 && M.CLEAR_HOLD_S === 60 && M.MAX_GAP_S === 6, "hold 10 s, clear 60 s, gap 6 s");
const T0 = 1_760_000_000;
assert(!scan(ser(T0, [0, 2, 4, 6, 8, 9.9], 3200)).raised, "9.9 s held does not warn");
assert(scan(ser(T0, [0, 2, 4, 6, 8, 10], 3200)).raised, "10 s held warns");
assert(!scan(run(T0, 8, 2, 3200)).raised, "8 s at 2 s cadence (5 samples) does not warn");
assert(scan(run(T0, 10, 2, 3200)).raised, "10 s at 2 s cadence (6 samples, 5 intervals) warns");
assert(!scan(run(T0, 30, 2, 3104.9)).raised, "3104.9 W never warns");
assert(scan(run(T0, 10, 2, 3105)).raised, "3105 W held 10 s warns");
assert(!scan(ser(T0, [0, 2, 9, 11], 3300)).raised, "7 s gap inside the hold → no warning");
assert(scan(ser(T0, [0, 6, 10], 3300)).raised, "6 s gap is allowed");
assert(!scan([...run(T0, 20, 2, 3300), [T0 + 27, 3300]]).raised, "gap > 6 s after a raise resets (never warn across missing data)");
assert(!scan([...run(T0, 4, 2, 3300), [T0 + 6, 3000], ...run(T0 + 8, 8, 2, 3300)]).raised, "a dip below 3105 restarts the hold");
assert(!scan([...run(T0, 12, 2, 3300), [T0 + 14, NaN], ...run(T0 + 16, 4, 2, 3300)]).raised, "a bad sample resets");
assert(!scan([...run(T0, 12, 2, 3300), [T0 + 14, -5]]).raised, "a negative sample resets");
const up = run(T0, 12, 2, 3300);
assert(scan([...up, ...run(T0 + 14, 120, 2, 2900)]).raised, "latched between 2760 and 3105");
assert(scan([...up, ...run(T0 + 14, 58, 2, 2700)]).raised, "below 2760 for 58 s → still raised");
assert(!scan([...up, ...run(T0 + 14, 60, 2, 2700)]).raised, "below 2760 for 60 s → cleared");
assert(scan([...up, ...run(T0 + 14, 40, 2, 2700), [T0 + 56, 2900], ...run(T0 + 58, 40, 2, 2700)]).raised, "a 2900 W sample restarts the clear hold");
assert(scan(ser(T0, [0, 2, 4, 6, 8, 10], 3200)).heldS === 10, "heldS = 10");
assert(scan([3, "x"]).raised === false && scan(null).raised === false, "junk input never warns");

const hi = run(T0, 14, 2, 3260);
const fresh = (samples, extra = {}) => ({ power_ok: true, now_w: samples[samples.length - 1][1], samples, v_ok: false, voltage_v: null, i_ok: false, current_a: null, ...extra });
let st = step(null, fresh(hi));
assert(st.raised && st.by === "W", "fresh history held → raised by W");
assert(text(st) === "Near limit 3.3 kW of 3.45 kVA · 14 s", "text W: " + text(st));
assert(text(step(null, fresh(run(T0, 80, 2, 3260)))) === "Near limit 3.3 kW of 3.45 kVA · 1 min", "held ≥ 60 s → min");
const tk = toks(st);
assert(tk.length === 4 && tk.filter((t) => t.amber).length === 1 && tk[1].amber && tk[1].text === "3.3 kW", "only the number is amber");
assert(text(step(null, fresh([...up, ...run(T0 + 14, 20, 2, 2900)]))) === "Near limit 2.9 kW of 3.45 kVA", "latched text, no hold suffix");
assert(!step(st, { ...fresh(hi), power_ok: false }).raised, "power 504 (stale) mid-warning → cleared");
assert(!step(st, { ...fresh(hi), now_w: null }).raised, "now_w null → cleared");
assert(!step(st, null).raised, "error → cleared");
assert(!step(st, { ...fresh(hi), samples: [] }).raised, "no samples → cleared");
const cleared = step(st, { ...fresh(hi), power_ok: false });
assert(!step(cleared, fresh(run(T0, 8, 2, 3260))).raised, "after stale, needs a full 10 s again");
// S = V·I fallback (Q1)
const low = run(T0, 14, 2, 2500);
const sIn = (v, i, extra = {}) => fresh(low, { v_ok: true, voltage_v: v, i_ok: true, current_a: i, ...extra });
let s1 = step(null, sIn(230, 13.6));
assert(!s1.raised, "S 3128 VA on one poll → not yet");
let s2 = step(s1, sIn(230, 13.6));
assert(s2.raised && s2.by === "VA", "S ≥ 3105 VA on two consecutive fresh polls → raised by VA");
assert(text(s2) === "Near limit 3.1 kVA of 3.45 kVA", "text VA: " + text(s2));
assert(!step(s1, sIn(230, 13.6, { v_ok: false })).raised, "voltage stale → no S fallback");
assert(!step(s1, sIn(230, 13.6, { i_ok: false })).raised, "current stale → no S fallback");
assert(step(s2, sIn(230, 13.0)).raised, "S 2990 VA latched");
assert(!step(s2, sIn(230, 11.9)).raised, "S 2737 VA clears");
assert(!step(step(null, sIn(230, 13.6)), sIn(230, 13.0)).raised, "streak needs two ≥ 3105 VA in a row");
assert(!step(s2, { ...sIn(230, 13.6), power_ok: false }).raised, "power stale clears the S fallback too");
assert(step(s1, fresh(hi, { v_ok: true, voltage_v: 230, i_ok: true, current_a: 13.6 })).by === "W", "W wins when both hold");
// Banner join (Q2)
const offLine = { tokens: [{ text: "Sabretooth ", amber: false }, { text: "offline 5 min", amber: true }] };
const j = has ? M.withNearLimit(offLine, st, false) : { text: "" };
assert(j.text === "Sabretooth offline 5 min · Near limit 3.3 kW of 3.45 kVA · 14 s", "offline first, then near-limit: " + j.text);
assert(has && M.withNearLimit(offLine, st, true).text === "Sabretooth offline 5 min", "Mystique offline → no near-limit tokens");
assert(has && M.withNearLimit({ tokens: [] }, st, false).visible === true, "near-limit alone makes the line visible");
assert(has && M.withNearLimit({ tokens: [] }, M.createNearState(), false).visible === false, "nothing → empty line");
assert(!!O && O.bannerHostProps({ visible: true })["aria-label"] === "Device status", "host aria-label 'Device status'");

// --- Cadence (REAL createOfflineController, fake timers) ---
function fakeClock() {
  let now = 0;
  let seq = 0;
  const q = new Map();
  return {
    setTimeoutFn: (fn, ms) => { const id = ++seq; q.set(id, { fn, at: now + ms }); return id; },
    clearTimeoutFn: (id) => { q.delete(id); },
    async advance(ms) {
      const end = now + ms;
      for (;;) {
        let next = null;
        for (const [id, e] of q) if (e.at <= end && (!next || e.at < next[1].at)) next = [id, e];
        if (!next) break;
        q.delete(next[0]);
        now = next[1].at;
        await next[1].fn();
        for (let k = 0; k < 10; k++) await Promise.resolve();
      }
      now = end;
    },
  };
}
const ages = { power_w: 1, voltage_v: 3, current_a: 3, frequency_hz: 3, energy_wh: 3, dht: 4 };
if (O && O.createOfflineController) {
  const clk = fakeClock();
  const doc = { hidden: false, l: null, addEventListener(_, f) { this.l = f; }, removeEventListener() { this.l = null; } };
  let calls = 0;
  let nearIn = fresh(hi);
  const lines = [];
  const ctrl = O.createOfflineController({
    fetchFn: async () => { calls++; return { ok: true, live_age_s: ages, sabretooth_status: "online", near: nearIn }; },
    onModel: (l) => lines.push(l),
    doc,
    setTimeoutFn: clk.setTimeoutFn,
    clearTimeoutFn: clk.clearTimeoutFn,
  });
  await ctrl.start();
  assert(calls === 1, "cadence: one fetch at start");
  assert((lines.at(-1)?.text || "").startsWith("Near limit 3.3 kW"), "cadence: near-limit rendered from the banner poll");
  await clk.advance(12_000);
  assert(calls === 1, "cadence: nothing at 12 s (never the 12 s tick)");
  await clk.advance(18_000);
  assert(calls === 2, "cadence: second fetch at 30 s");
  nearIn = { ...fresh(hi), power_ok: false };
  await clk.advance(30_000);
  assert(calls === 3 && lines.at(-1)?.visible === false, "cadence: stale power on the next poll → line gone");
  doc.hidden = true;
  doc.l && doc.l();
  await clk.advance(120_000);
  assert(calls === 3, "cadence: paused while hidden");
  nearIn = fresh(hi);
  doc.hidden = false;
  doc.l && doc.l();
  for (let k = 0; k < 10; k++) await Promise.resolve();
  assert(calls === 4 && (lines.at(-1)?.text || "").includes("Near limit"), "cadence: fetch now on visible");
  ctrl.stop();
} else {
  assert(false, "cadence: controller loads");
}

if (fails.length) {
  console.error(`check-nearlimit: ${fails.length} of ${n} FAIL`);
  process.exit(1);
}
console.log(`OK check-nearlimit.mjs (${n} asserts)`);

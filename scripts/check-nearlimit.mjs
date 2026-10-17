#!/usr/bin/env node
/**
 * CI: v0.92 calm near-limit warning — wiring + REAL lib/nearlimit.mjs model (10 s hold, 9.9 s
 * does not warn, gap ≤ 6 s, 2760 W / 60 s clear, S = V·I fallback, stale → cleared) + cadence on
 * the REAL controllers with one fake clock: near-limit on its own 10 s chain (Benje review),
 * offline banner still 30 s, never the 12 s tick. Display only.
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
assert(/Magneto — v1\.12/.test(page) && page.includes("web v1.12"), "title v1.12");
assert(pkg.version === "0.12.0", "package version unchanged 0.12.0");
assert(lib.length > 0, "lib/nearlimit.mjs exists");
const ban = read("app/offline-banner.tsx");
const ar = read("app/auto-refresh.tsx");
const nr = read("app/api/near-limit/route.ts");
assert(!/from "\.\/nearlimit/.test(off) && /opts\.onModel\(buildOfflineLine\(state\), state\);/.test(off), "offline controller carries only its own data (state passed for Mystique offline)");
assert(/createNearController\(\{[\s\S]*?fetch\("\/api\/near-limit"/.test(ban), "banner starts the near-limit controller on /api/near-limit");
assert(/createOfflineController\(\{[\s\S]*?fetch\("\/api\/offline"/.test(ban), "banner keeps the offline controller on /api/offline");
assert(/withNearLimit\(offLine, near, mystiqueOffline\)/.test(ban), "banner line joins near-limit (offline first, Mystique offline → none)");
assert(!/near|Near/.test(ar) && !/magneto-refresh|router\.refresh|auto-refresh/.test(ban + lib), "never hooks the 12 s tick / magneto-refresh");
assert(/fetchNearLimitInput\(\)/.test(nr) && /no-store/.test(nr), "/api/near-limit route proxies fetchNearLimitInput");
assert(/samples = samples\.filter\(\(x\) => x\[0\] >= lastT - NEAR_WINDOW_S\);/.test(mag), "10 s request trimmed to the last NEAR_WINDOW_S of history");
assert(off.includes('"aria-label": "Device status"'), "banner labelled 'Device status'");
assert((off.match(/setTimeoutFn\(/g) || []).length === 1, "still exactly one timer in the banner controller");
assert(!/setInterval/.test(lib) && (lib.match(/setT\(/g) || []).length === 1, "near-limit: exactly one setTimeout chain, no setInterval");
assert(/const \[ing, st\] = await Promise\.all\(\[/.test(mag) && !/fetchNearLimitInput\(\),/.test(mag), "split: banner request no longer carries near-limit");
assert(["/telemetry/mystique/power\"", "/telemetry/mystique/power/history\"", "/telemetry/mystique/voltage\"", "/telemetry/mystique/current\""].every((r) => mag.includes('bearerFetch("' + r)), "near-limit uses existing routes only");
assert(/if \(res\.status !== 200\) return null;/.test(mag) && /power_ok: p != null/.test(mag), "power_ok only on a 200 (504 stale → false)");
assert(/return \{ ok: true, live_age_s, sabretooth_status \};/.test(mag), "/api/offline body back to its own data");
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
// Latch outlives the 90 s window (state seeds the scan); 60 s clear fits inside one window
assert(has && M.NEAR_POLL_MS === 10_000 && M.NEAR_WINDOW_S === 90, "own 10 s chain, 90 s window (≥ 60 s clear + 10 s poll + 6 s gap)");
const win = (end, f) => { const o = []; for (let t = end - 90; t <= end + 1e-9; t += 2) o.push([T0 + t, f(t)]); return o; };
let L = step(null, fresh(win(100, (t) => (t >= 80 ? 3300 : 2400))));
assert(L.raised, "window raise");
for (let k = 1; k <= 30; k++) L = step(L, fresh(win(100 + 10 * k, (t) => (t > 100 ? 2900 : t >= 80 ? 3300 : 2400))));
assert(L.raised && text(L) === "Near limit 2.9 kW of 3.45 kVA", "latched for 300 s at 2.9 kW although the raise left the 90 s window");
let C = L;
for (let k = 1; k <= 5; k++) C = step(C, fresh(win(400 + 10 * k, (t) => (t > 400 ? 2700 : 2900))));
assert(C.raised, "50 s below 2760 → still latched");
C = step(C, fresh(win(462, (t) => (t > 400 ? 2700 : 2900))));
assert(!C.raised, "60 s below 2760 (402→462) inside the window → cleared");
assert(!step(L, { ...fresh(win(410, () => 2900)), power_ok: false }).raised, "stale drops the latch too");
assert(has && !M.scanPower(win(100, () => 2900)).raised && M.scanPower(win(100, () => 2900), true).raised, "seed only via previous state");

// Banner join (Q2)
const offLine = { tokens: [{ text: "Sabretooth ", amber: false }, { text: "offline 5 min", amber: true }] };
const j = has ? M.withNearLimit(offLine, st, false) : { text: "" };
assert(j.text === "Sabretooth offline 5 min · Near limit 3.3 kW of 3.45 kVA · 14 s", "offline first, then near-limit: " + j.text);
assert(has && M.withNearLimit(offLine, st, true).text === "Sabretooth offline 5 min", "Mystique offline → no near-limit tokens");
assert(has && M.withNearLimit({ tokens: [] }, st, false).visible === true, "near-limit alone makes the line visible");
assert(has && M.withNearLimit({ tokens: [] }, M.createNearState(), false).visible === false, "nothing → empty line");
assert(!!O && O.bannerHostProps({ visible: true })["aria-label"] === "Device status", "host aria-label 'Device status'");

// --- Cadence (REAL createNearController + REAL createOfflineController, one fake clock) ---
function fakeClock() {
  let now = 0;
  let seq = 0;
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
const flushQ = async () => { for (let k = 0; k < 20; k++) await Promise.resolve(); };
if (O && O.createOfflineController && M && M.createNearController) {
  const clk = fakeClock();
  const ls = [];
  const doc = { hidden: false, addEventListener(_, f) { ls.push(f); }, removeEventListener(_, f) { const k = ls.indexOf(f); if (k >= 0) ls.splice(k, 1); } };
  const fireVis = async () => { for (const f of ls.slice()) f(); await flushQ(); };
  const nearAt = [];
  const banAt = [];
  let nearIn = fresh(hi);
  let lastNear = null;
  const nc = M.createNearController({
    fetchFn: async () => { nearAt.push(clk.now()); return nearIn; },
    onState: (st) => { lastNear = st; },
    doc, setTimeoutFn: clk.setTimeoutFn, clearTimeoutFn: clk.clearTimeoutFn,
  });
  const oc = O.createOfflineController({
    fetchFn: async () => { banAt.push(clk.now()); return { ok: true, live_age_s: ages, sabretooth_status: "online" }; },
    onModel: () => {},
    doc, setTimeoutFn: clk.setTimeoutFn, clearTimeoutFn: clk.clearTimeoutFn,
  });
  await nc.start();
  await oc.start();
  assert(nearAt.join() === "0" && banAt.join() === "0", "cadence: both fetch once at start");
  assert(!!lastNear && lastNear.raised, "cadence: near-limit raised from its own fetch");
  await clk.advance(10_000);
  assert(nearAt.join() === "0,10000", "cadence: near-limit fetch at 10 s: " + nearAt.join());
  await clk.advance(2_000);
  assert(nearAt.length === 2 && banAt.length === 1, "cadence: nothing extra on the 12 s tick");
  await clk.advance(8_000);
  assert(nearAt.join() === "0,10000,20000", "cadence: near-limit fetch at 20 s: " + nearAt.join());
  await clk.advance(10_000);
  assert(nearAt.join() === "0,10000,20000,30000", "cadence: near-limit fetch at 30 s");
  assert(banAt.join() === "0,30000", "cadence: banner still every 30 s: " + banAt.join());
  nearIn = { ...fresh(hi), power_ok: false };
  await clk.advance(10_000);
  assert(lastNear && !lastNear.raised, "cadence: stale on the next 10 s poll → cleared");
  doc.hidden = true;
  await fireVis();
  const n0 = nearAt.length;
  const b0 = banAt.length;
  await clk.advance(120_000);
  assert(nearAt.length === n0 && banAt.length === b0, "cadence: paused while hidden (both chains)");
  nearIn = fresh(hi);
  doc.hidden = false;
  await fireVis();
  assert(nearAt.length === n0 + 1, "cadence: exactly one near-limit fetch on visible");
  assert(lastNear && lastNear.raised, "cadence: visible fetch re-evaluates at once");
  const tv = clk.now();
  await clk.advance(10_000);
  assert(nearAt.length === n0 + 2 && nearAt.at(-1) === tv + 10_000, "cadence: chain resumes 10 s after visible");
  nc.stop();
  oc.stop();
  await clk.advance(60_000);
  assert(nearAt.length === n0 + 2, "cadence: stop ends the chain");
  // Hidden while a fetch is in flight: no timer is armed afterwards (the in-flight guard).
  {
    const c2 = fakeClock();
    const d2 = { hidden: false, addEventListener() {}, removeEventListener() {} };
    const at2 = [];
    let release;
    const ctl = M.createNearController({
      fetchFn: () => { at2.push(c2.now()); return at2.length === 2 ? new Promise((r) => { release = () => r(fresh(hi)); }) : Promise.resolve(fresh(hi)); },
      onState: () => {},
      doc: d2, setTimeoutFn: c2.setTimeoutFn, clearTimeoutFn: c2.clearTimeoutFn,
    });
    await ctl.start();
    const tick = c2.advance(10_000); // 2nd fetch starts and hangs
    await flushQ();
    d2.hidden = true; // hidden before it resolves (no visibility event delivered)
    release();
    await tick;
    await c2.advance(60_000);
    assert(at2.length === 2, "cadence: hidden during an in-flight fetch → no further polls: " + at2.join());
    ctl.stop();
  }
  // Out-of-order responses: an older, slower reply never overwrites a newer one.
  {
    const c3 = fakeClock();
    const states = [];
    let slow;
    let k3 = 0;
    const ctl = M.createNearController({
      fetchFn: () => { k3++; return k3 === 1 ? new Promise((r) => { slow = () => r(fresh(hi)); }) : Promise.resolve({ ...fresh(hi), power_ok: false }); },
      onState: (st) => states.push(st.raised),
      setTimeoutFn: c3.setTimeoutFn, clearTimeoutFn: c3.clearTimeoutFn,
    });
    void ctl.start(); // first (slow, raised) fetch pending
    await flushQ();
    await ctl.refresh(); // newer: stale → not raised
    slow();
    await flushQ();
    assert(states.join() === "false" && ctl.getState().raised === false, "cadence: stale (older) reply dropped: " + states.join());
    ctl.stop();
  }
} else if (O && O.createOfflineController) {
  // Older build: near-limit can only ride the banner poll. Same expectations, measured on the
  // REAL offline controller, so the failure shows the behaviour (no near-limit fetch at 10 / 20 s).
  assert(false, "cadence: near-limit controller exists");
  const clk = fakeClock();
  const doc = { hidden: false, addEventListener() {}, removeEventListener() {} };
  const at = [];
  const oc = O.createOfflineController({
    fetchFn: async () => { at.push(clk.now()); return { ok: true, live_age_s: ages, sabretooth_status: "online", near: fresh(hi) }; },
    onModel: () => {},
    doc, setTimeoutFn: clk.setTimeoutFn, clearTimeoutFn: clk.clearTimeoutFn,
  });
  await oc.start();
  await clk.advance(10_000);
  assert(at.join() === "0,10000", "cadence: near-limit fetch at 10 s: got " + at.join());
  await clk.advance(10_000);
  assert(at.join() === "0,10000,20000", "cadence: near-limit fetch at 20 s: got " + at.join());
  oc.stop();
} else {
  assert(false, "cadence: controllers load");
}

if (fails.length) {
  console.error(`check-nearlimit: ${fails.length} of ${n} FAIL`);
  process.exit(1);
}
console.log(`OK check-nearlimit.mjs (${n} asserts)`);

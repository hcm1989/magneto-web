#!/usr/bin/env node
/**
 * CI: v0.92 calm near-limit warning — wiring + REAL lib/nearlimit.mjs model (10 s hold, 9.9 s
 * does not warn, gap ≤ 6 s, 2760 W / 60 s clear, S = V·I fallback, stale → cleared) + cadence on
 * the REAL controllers with one fake clock: near-limit on its own 10 s chain (Benje review),
 * offline banner still 30 s, never the 12 s tick. Display only. v1.16: section P = parity of the REAL
 * fetchNearLimitInput vs a frozen dd3e14a golden; v1.22: 1 request per call (/power/recent?window_s=90).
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
assert(/Magneto — v0\.22\.0/.test(page) && page.includes("web v0.22.0"), "title v1.55");
assert(pkg.version === "0.22.0", "package version unchanged 0.12.0");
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
assert(mag.includes("bearerFetch(MYSTIQUE_SNAPSHOT_PATH)") && mag.includes('bearerFetch("/telemetry/mystique/power/history")'), "near-limit uses existing routes only (v1.16: snapshot + /power/history)");
assert(/if \(res\.status !== 200\) return none;/.test(mag) && /power_ok: p != null/.test(mag) && /const p = finiteOrNull\(leaves\.power_w\);/.test(mag), "power_ok only on a finite leaf in a 200 /power/recent snapshot (null / stale / link_down → false; v1.22)");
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

// --- v1.16 Parity: REAL fetchNearLimitInput (lib/magneto.ts transpiled) vs a FROZEN golden ---
// GEN=1 ran ONCE on main dd3e14a (4 single reads) → scripts/fixtures/nearlimit-input.json (sha-pinned).
// v1.22: 1 request per call (/power/recent?window_s=90), response byte-identical in every state except
// the half-failure N10 (bad snapshot JSON) → all-empty (Q2; check-nearlimit-recent.mjs has the 2599d90 golden).
{
  const crypto = await import("node:crypto");
  const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
  const eq = (a, b, msg) => assert(a === b, `${msg}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
  process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:9";
  process.env.MAGNETO_API_TOKEN = "check-dummy-token";
  const LV = ["power_w", "voltage_v", "current_a", "frequency_hz", "energy_wh"];
  const VAL = { power_w: 3260.5, voltage_v: 231.0, current_a: 14.1, frequency_hz: 50.01, energy_wh: 1234567.0 };
  const all = (s) => Object.fromEntries(LV.map((l) => [l, s]));
  const T1 = 1792220000;
  const hist = (gap) => {
    const s = [];
    for (let t = T1 - 120; t <= T1; t += 2) if (!(gap && t > T1 - 40 && t < T1 - 30)) s.push([t, 3260.5]);
    return { now_w: 3260.5, samples: s };
  };
  const ST = (l) => ["stale", `${l} stale: last update 20 s ago (ttl 12 s)`];
  const SC = {
    N01: { leaves: all("ok") },
    N02: { leaves: { ...all("ok"), power_w: ST("power_w") } },
    N03: { leaves: { ...all("ok"), power_w: "link" }, down: 40 },
    N04: { leaves: { ...all("ok"), power_w: "never" } },
    N05: { leaves: { ...all("ok"), voltage_v: ST("voltage_v") } },
    N06: { leaves: { ...all("ok"), current_a: "link" }, down: 40 },
    N07: { leaves: all("link"), down: 40 },
    N08: { top: 401 },
    N09: { top: 500 },
    N10: { leaves: all("ok"), badjson: true },
    N11: { leaves: all("ok"), hist503: true },
    N12: { top: "net" },
    N13: { leaves: all("ok"), gap: true },
    N14: { leaves: { ...all("ok"), voltage_v: "never", current_a: "never" } },
    N16: { leaves: { ...all("ok"), power_w: "str", current_a: "str" } }, // non-number leaf (string "3260.5") → that part false
    N15: { leaves: all("ok"), snap404: true }, // Q1: older API → no fallback, no warning (branch-only, not in golden)
  };
  const GOLD_IDS = Object.keys(SC).filter((k) => k !== "N15");
  const J = (status, o) => ({ status, text: JSON.stringify(o) });
  const ROUTE = { "/telemetry/mystique/power": "power_w", "/telemetry/mystique/voltage": "voltage_v", "/telemetry/mystique/current": "current_a" };
  const answer = (p, sc) => {
    if (sc.top === "net") throw new TypeError("fetch failed");
    if (sc.top === 401) return J(401, { detail: "Invalid token" });
    if (sc.top === 500) return J(500, { detail: "Internal Server Error" });
    if (p === "/telemetry/mystique/power/history") return sc.hist503 ? J(503, { detail: "no power history yet" }) : J(200, hist(sc.gap));
    if (sc.badjson && p !== "/telemetry/mystique/power/history") return { status: 200, text: "<html>proxy</html>" };
    if (p === "/telemetry/mystique/power/recent") {
      if (sc.snap404) return J(404, { detail: "Not Found" });
      if (sc.badjson) return { status: 200, text: "<html>proxy</html>" };
      const h = sc.hist503 ? null : hist(sc.gap);
      if (h) h.samples = h.samples.filter((x) => x[0] >= h.samples[h.samples.length - 1][0] - 90);
      return J(200, { snapshot: JSON.parse(answer("/telemetry/mystique/snapshot", sc).text), history: h, unavailable: h ? {} : { history: "no power_w history yet" }, window_s: 90, as_of_t: T1 + 0.4 });
    }
    if (p === "/telemetry/mystique/snapshot") {
      if (sc.snap404) return J(404, { detail: "Not Found" });
      const leaves = {}, stale = {}, ld = [];
      for (const l of LV) { const s = sc.leaves[l]; leaves[l] = s === "ok" ? VAL[l] : s === "str" ? String(VAL[l]) : null; if (s === "link") ld.push(l); if (Array.isArray(s)) stale[l] = s[1]; }
      leaves.energy_kwh = leaves.energy_wh === null ? null : 1234.567;
      return J(200, { leaves, stale, link_down: ld, mqtt_down_for_s: sc.down ?? null, as_of_t: T1 + 0.4 });
    }
    const l = ROUTE[p];
    if (l) {
      const s = sc.leaves[l];
      if (s === "never") return J(503, { detail: `no ${l} yet` });
      if (s === "link") return J(504, { detail: `${l} stale: mqtt link down ${sc.down} s (grace 15 s)` });
      if (Array.isArray(s)) return J(504, { detail: s[1] });
      return J(200, { [l]: s === "str" ? String(VAL[l]) : VAL[l] });
    }
    return J(404, { detail: "Not Found" });
  };
  let calls = [], cur = {};
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => { const u = new URL(String(url)); const p = u.pathname; calls.push(p + u.search); const a = answer(p, cur); return new Response(a.text, { status: a.status, headers: { "content-type": "application/json" } }); };
  const ts = (await import("typescript")).default;
  const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-near-"));
  let G = null;
  try {
    const src = read("lib/magneto.ts").replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href)}`);
    fs.writeFileSync(path.join(tmp, "magneto.mjs"), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
    G = await import(pathToFileURL(path.join(tmp, "magneto.mjs")).href);
  } catch (e) { assert(false, `P load lib/magneto.ts failed: ${e && e.message}`); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const run = async (id) => { cur = SC[id]; calls = []; try { return await G.fetchNearLimitInput(); } catch (e) { return { thrown: String(e) }; } };
  const GOLD_PATH = "scripts/fixtures/nearlimit-input.json";
  if (process.env.GEN === "1") {
    const cases = {};
    for (const id of GOLD_IDS) cases[id] = { out: await run(id), calls: [...calls] };
    fs.mkdirSync(path.join(root, "scripts/fixtures"), { recursive: true });
    fs.writeFileSync(path.join(root, GOLD_PATH), JSON.stringify({ _source: "magneto-web dd3e14a real fetchNearLimitInput() (GEN=1, v1.16)", cases }, null, 1) + "\n");
    console.log("GEN wrote " + GOLD_PATH); process.exit(0);
  }
  const RAW = read(GOLD_PATH);
  let GOLD = { cases: {} };
  try { GOLD = JSON.parse(RAW); } catch { assert(false, `P1 ${GOLD_PATH} missing / not JSON`); }
  eq(sha(RAW), "c61da1d448d4841a01bb9c8e324f86034352bfb3a9cccc9ce51a3454f788e89c", "P1 frozen near-limit golden byte-identical to the dd3e14a recording");
  const snapH = JSON.stringify(["/telemetry/mystique/power/recent?window_s=90"]);
  const NONE = { power_ok: false, now_w: null, samples: [], v_ok: false, voltage_v: null, i_ok: false, current_a: null };
  const txt = (inp) => toks(step(null, inp)).map((t) => t.text).join("");
  for (const id of GOLD_IDS) {
    const out = await run(id);
    if (id === "N10") { // v1.22 Q2: half-failure → all-empty, banner text unchanged ("")
      eq(JSON.stringify(out), JSON.stringify(NONE), "P1 N10 bad JSON → all-empty (v1.22 Q2)");
      eq(JSON.stringify(calls), snapH, "P2 N10 exactly 1 request (/power/recent)");
      eq(txt(out), txt(GOLD.cases.N10 ? GOLD.cases.N10.out : {}), "P3 N10 banner text identical");
      continue;
    }
    const g = GOLD.cases[id] || {};
    eq(JSON.stringify(out), JSON.stringify(g.out), `P1 ${id} response identical to dd3e14a`);
    eq(JSON.stringify(calls), snapH, `P2 ${id} exactly 1 request (/power/recent?window_s=90)`);
    if (g.out && !g.out.thrown) eq(txt(out), txt(g.out), `P3 ${id} banner text identical`);
  }
  assert(/^Near limit 3\.3 kW of 3\.45 kVA/.test(txt(GOLD.cases.N01 ? GOLD.cases.N01.out : {})), "P3 N01 golden warns 'Near limit 3.3 kW of 3.45 kVA'");
  assert(txt(GOLD.cases.N02 ? GOLD.cases.N02.out : {}) === "", "P3 N02 stale power never warns");
  const n15 = await run("N15");
  eq(JSON.stringify(n15), JSON.stringify(NONE), "P4 Q1 /power/recent 404 (older API): all-empty, no fallback (v1.22)");
  eq(JSON.stringify(calls), snapH, "P4 Q1 404: exactly 1 request, no fallback");
  eq(txt(n15), "", "P4 Q1 snapshot 404: no near-limit warning");
  const nl = mag.slice(mag.indexOf("export async function fetchNearLimitInput"), mag.indexOf("\n}\n", mag.indexOf("export async function fetchNearLimitInput")));
  assert(!/bearerFetch\("\/telemetry\/mystique\/(power|voltage|current)"\)/.test(nl), "P4 no single power / voltage / current read in fetchNearLimitInput");
  assert(!nl.includes("/power/history") && !nl.includes("MYSTIQUE_SNAPSHOT_PATH") && /POWER_RECENT_PATH\}\?window_s=\$\{NEAR_WINDOW_S\}/.test(nl), "P4 one /power/recent read (v1.22), snapshot + /power/history pair gone");
  assert(!/\bnumField\b/.test(mag), "P4 numField deleted (Q3)");
  eq(sha(lib), "30f257ca8c7fff7580ac09ce98521c4ef83d2053719cc37cf2e2d8037ac19dca", "P4 lib/nearlimit.mjs byte-identical to dd3e14a");
  eq(sha(read("app/api/near-limit/route.ts")), "e96eb151a33631f1b5a4238ebdaed098e94411517c875bb8299e94b7ea4769c1", "P4 app/api/near-limit/route.ts byte-identical to dd3e14a");
  eq(JSON.parse(read("package.json")).version, "0.22.0", "P4 package stays 0.12.0");
  globalThis.fetch = realFetch;
}

if (fails.length) {
  console.error(`check-nearlimit: ${fails.length} of ${n} FAIL`);
  process.exit(1);
}
console.log(`OK check-nearlimit.mjs (${n} asserts)`);

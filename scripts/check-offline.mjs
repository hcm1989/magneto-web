#!/usr/bin/env node
/**
 * CI: v0.87 calm offline banner — wiring + model (threshold, hysteresis, Benje min-age rule,
 * text, never red, error freeze) + cadence on the REAL lib/offline.mjs controller with fake timers.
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
assert(/import OfflineBanner from "\.\/offline-banner"/.test(page), "page imports OfflineBanner");
assert(
  /<EnergyDaysStrip\s*\/>\s*<OfflineBanner\s*\/>\s*<IngestHealthLine\s*\/>/.test(page),
  "banner directly above the ingest line",
);
assert(
  page.includes("main.silent-cockpit #cockpit-cards .mg-grid section:has([data-offline-banner]) { filter: none; }"),
  "silent mode does not grey the banner",
);
assert(/Magneto — v0\.87/.test(page) && page.includes("web v0.87"), "title v0.87");
const banner = read("app/offline-banner.tsx");
assert(banner.includes("createOfflineController"), "banner uses the real controller");
assert(banner.includes('data-offline-banner="1"'), "banner marker");
assert(banner.includes('"/api/offline"'), "banner fetches /api/offline");
assert(/l\.visible && !shown\.current\) pinGroupOpen\("Mystique"\)/.test(banner), "raise opens the Mystique group (collapse never hides it)");
assert(/export function pinGroupOpen[\s\S]{0,200}dispatchEvent\(new CustomEvent\(PIN_EVENT/.test(read("app/strip-nav.tsx")), "pinGroupOpen pins without scrolling");
assert(!/AUTO_REFRESH|12_000|12000|router\.refresh/.test(banner), "banner not on the 12 s tick");
assert(!/#f0a8a8|C_RED|color:\s*["']?red/i.test(banner), "banner never red");
const route = read("app/api/offline/route.ts");
assert(route.includes("fetchOfflineStatus"), "api/offline proxies fetchOfflineStatus");
const magneto = read("lib/magneto.ts");
const fo = magneto.slice(magneto.indexOf("export async function fetchOfflineStatus"));
assert(magneto.includes("export async function fetchOfflineStatus"), "fetchOfflineStatus exported");
assert(fo.includes('"/telemetry/mystique/ingest"') && fo.includes('"/telemetry/sabretooth/status"'), "existing routes only");
assert(/status === 401\) return \{ ok: false, error: "status unavailable"/.test(fo), "401 → status unavailable");
const pkg = JSON.parse(read("package.json") || "{}");
assert(pkg.version === "0.12.0", "package stays 0.12.0");
assert(JSON.stringify(pkg.dependencies) === JSON.stringify({ next: "^15.0.0", react: "^19.0.0", "react-dom": "^19.0.0" }), "no new deps");
assert(read(".github/workflows/ci.yml").includes("node scripts/check-offline.mjs"), "CI runs check-offline");

// --- Model (real module) ---
const modPath = path.join(root, "lib/offline.mjs");
let M = null;
if (fs.existsSync(modPath)) M = await import(pathToFileURL(modPath).href);
assert(M != null, "lib/offline.mjs present");
if (M) {
  const {
    OFFLINE_POLL_MS, RAISE_S, CLEAR_S, RAISE_POLLS, C_AMBER, UNAVAILABLE,
    mystiqueAge, formatOfflineFor, createOfflineState, stepOffline, buildOfflineLine,
    createOfflineController,
  } = M;
  assert(OFFLINE_POLL_MS === 30_000, "poll 30 s");
  assert(RAISE_S === 120 && CLEAR_S === 60 && RAISE_POLLS === 2, "thresholds 120/60 ×2");
  assert(C_AMBER === "#f0d78c" && UNAVAILABLE === "status unavailable", "amber + unavailable copy");

  const ages = (m, dht = 5) => ({ power_w: m, voltage_v: m, current_a: m, frequency_hz: m, energy_wh: m, dht });
  const ok = (live, st = "online") => ({ ok: true, live_age_s: live, sabretooth_status: st });
  const run = (inputs, s = createOfflineState()) => inputs.reduce((acc, i) => stepOffline(acc, i), s);
  const text = (s) => buildOfflineLine(s).text;

  // Benje min-age rule: freshest leaf wins; one stuck leaf can't call it offline
  assert(mystiqueAge({ power_w: 900, voltage_v: 3, current_a: 900, frequency_hz: null, energy_wh: 900 }) === 3, "min-age: freshest leaf");
  assert(mystiqueAge({ power_w: null, voltage_v: null }) === null, "min-age: all null → null");
  assert(mystiqueAge({ power_w: Infinity, voltage_v: NaN, energy_wh: 200 }) === 200, "min-age: non-finite ignored");
  const stuck = { ...ages(5), power_w: 600 };
  assert(!run([ok(stuck), ok(stuck), ok(stuck)]).mystique.offline, "min-age: one stuck leaf ×3 → still online");

  // Threshold: >=120 s on 2 polls in a row
  assert(!run([ok(ages(119)), ok(ages(119.9))]).mystique.offline, "119 s ×2 → no banner");
  assert(!run([ok(ages(121))]).mystique.offline, "121 s ×1 → no banner");
  assert(!run([ok(ages(130)), ok(ages(70)), ok(ages(130))]).mystique.offline, "streak resets on a non-bad poll");
  const up = run([ok(ages(120)), ok(ages(240))]);
  assert(up.mystique.offline && text(up) === "Mystique offline 4 min", "120 s ×2 → 'Mystique offline 4 min'");
  // Hysteresis: hold between 60 and 120; clear on one poll under 60
  const held = run([ok(ages(90)), ok(ages(61))], up);
  assert(held.mystique.offline, "hysteresis: 90 s / 61 s keep it offline");
  assert(!run([ok(ages(59))], held).mystique.offline, "one poll < 60 s clears");
  assert(run([ok(ages(60))], held).mystique.offline, "exactly 60 s does not clear");
  // Null never raises; null while offline holds
  assert(!run([ok(ages(null)), ok(ages(null)), ok(ages(null))]).mystique.offline, "null age never raises");
  assert(run([ok(ages(null))], up).mystique.offline, "null while offline holds");

  // Sabretooth: status offline ×2 or dht >=120 ×2
  const sOff = run([ok(ages(5, 300), "offline"), ok(ages(5, 330), "offline")]);
  assert(text(sOff) === "Sabretooth offline 5 min", "Sabretooth offline 5 min (dht age)");
  assert(!run([ok(ages(5, 5), "offline")]).sabretooth.offline, "status offline ×1 → no banner");
  assert(text(run([ok(ages(5, null), "offline"), ok(ages(5, null), "offline")])) === "Sabretooth offline", "no dht age → no minutes");
  assert(run([ok(ages(5, 200)), ok(ages(5, 200))]).sabretooth.offline, "dht stale ×2 with status online → offline");
  assert(!run([ok(ages(5, 5), "online")], sOff).sabretooth.offline, "status online + fresh dht clears");
  assert(run([ok(ages(5, 90), "online")], sOff).sabretooth.offline, "Sabretooth hysteresis holds at 90 s");
  assert(!run([ok(ages(5, 5), null), ok(ages(5, 5), null)]).sabretooth.offline, "unknown status (503) never raises");
  // Fix (Benje): raised by stale DHT while status is 503 (null) must clear on a fresh DHT
  {
    const s503 = run([ok(ages(5, 200), null), ok(ages(5, 230), null)]);
    assert(s503.sabretooth.offline, "st null: stale DHT x2 raises");
    assert(!run([ok(ages(5, 10), null)], s503).sabretooth.offline, "st null: fresh DHT (<60) clears");
    assert(run([ok(ages(5, 90), null)], s503).sabretooth.offline, "st null: DHT 90 s holds");
  }

  // Text
  assert(formatOfflineFor(3599) === "offline 59 min" && formatOfflineFor(3600) === "offline 1 h", "hours from 60 min");
  assert(formatOfflineFor(7300) === "offline 2 h", "2 h");
  const both = run([ok(ages(300, 300), "offline"), ok(ages(300, 300), "offline")]);
  assert(text(both) === "Mystique offline 5 min · Sabretooth offline 5 min", "both on one line joined by ' · '");
  assert(!buildOfflineLine(run([ok(ages(5))])).visible && text(run([ok(ages(5))])) === "", "nothing while both online");
  const toks = buildOfflineLine(both).tokens;
  assert(toks.filter((t) => t.amber).map((t) => t.text).join("|") === "offline 5 min|offline 5 min", "only the offline text is amber");

  // Errors / 401: muted 'status unavailable', frozen state, no flip, no streak change
  const errUp = run([{ ok: false, status: 401 }], up);
  assert(errUp.mystique.offline && text(errUp) === "Mystique offline 4 min · status unavailable", "401 while offline freezes + unavailable");
  const half = run([ok(ages(200))]);
  const halfErr = run([{ ok: false }, { ok: false }], half);
  assert(!halfErr.mystique.offline && halfErr.mystique.streak === 1, "errors never advance the streak");
  assert(text(run([{ ok: false, status: 401 }])) === "status unavailable", "401 while online → only 'status unavailable'");
  assert(buildOfflineLine(run([{ ok: false }])).tokens.every((t) => !t.amber), "unavailable is muted");
  assert(!run([ok(ages(5))], errUp).unavailable, "recovers from unavailable");

  // --- Cadence: REAL createOfflineController with fake timers + fake document ---
  let now = 0;
  const timers = new Map();
  let tid = 0;
  const setTimeoutFn = (fn, ms) => { tid++; timers.set(tid, { fn, at: now + ms }); return tid; };
  const clearTimeoutFn = (id) => { timers.delete(id); };
  const listeners = {};
  const doc = {
    hidden: false,
    addEventListener: (t, f) => { (listeners[t] ||= []).push(f); },
    removeEventListener: (t, f) => { listeners[t] = (listeners[t] || []).filter((x) => x !== f); },
  };
  const flush = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  async function advance(ms) {
    const target = now + ms;
    for (;;) {
      let next = null;
      for (const [id, t] of timers) if (t.at <= target && (!next || t.at < next[1].at)) next = [id, t];
      if (!next) break;
      timers.delete(next[0]);
      now = next[1].at;
      await next[1].fn();
      await flush();
    }
    now = target;
  }
  const calls = [];
  const models = [];
  const ctrl = createOfflineController({
    fetchFn: async () => { calls.push(now); return ok(ages(5)); },
    onModel: (m) => models.push(m),
    doc, setTimeoutFn, clearTimeoutFn,
  });
  await ctrl.start();
  await flush();
  assert(calls.length === 1 && calls[0] === 0, "cadence: 1 call at boot");
  await advance(12_000);
  assert(calls.length === 1, "cadence: none at 12 s");
  await advance(12_000);
  assert(calls.length === 1, "cadence: none at 24 s");
  await advance(6_000);
  assert(calls.length === 2 && calls[1] === 30_000, "cadence: call at 30 s");
  await advance(30_000);
  assert(calls.length === 3 && calls[2] === 60_000, "cadence: call at 60 s");
  doc.hidden = true;
  (listeners.visibilitychange || []).forEach((f) => f());
  await advance(120_000);
  assert(calls.length === 3, "cadence: paused while hidden");
  doc.hidden = false;
  (listeners.visibilitychange || []).forEach((f) => f());
  await flush();
  assert(calls.length === 4 && calls[3] === 180_000, "cadence: one call on visible");
  await advance(29_000);
  assert(calls.length === 4, "cadence: chain re-armed from visible (no extra call)");
  await ctrl.refresh();
  await flush();
  assert(calls.length === 5, "cadence: one call on refresh");
  await advance(29_999);
  assert(calls.length === 5, "cadence: refresh reset the chain");
  await advance(1);
  assert(calls.length === 6, "cadence: next call 30 s after refresh");
  assert(models.length === 6 && models.every((m) => !m.visible), "all online → nothing rendered");
  ctrl.stop();
  await advance(300_000);
  assert(calls.length === 6 && timers.size === 0, "stop clears the chain");
  assert((listeners.visibilitychange || []).length === 0, "stop removes the visibility listener");

  // Stale in-flight response is dropped (apply gate)
  {
    const seq = [];
    const c2 = createOfflineController({
      fetchFn: () => new Promise((r) => { seq.push(r); }),
      onModel: (m) => models2.push(m),
      setTimeoutFn, clearTimeoutFn,
    });
    const models2 = [];
    void c2.start();
    void c2.refresh();
    await flush();
    seq[1](ok(ages(5)));
    await flush();
    seq[0]({ ok: false });
    await flush();
    assert(models2.length === 1 && !c2.getState().unavailable, "stale in-flight result ignored");
    c2.stop();
  }
}

if (fails.length) {
  console.error(`check-offline: ${fails.length} of ${n} asserts FAILED`);
  process.exit(1);
}
console.log(`OK check-offline.mjs (${n} asserts)`);

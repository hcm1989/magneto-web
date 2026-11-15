#!/usr/bin/env node
/**
 * CI: v0.91 today's peak power line — wiring (fail-on-main) + real lib/peak.mjs model +
 * real createIngestPoller cadence with fake timers (own 60 s chain, never the 12 s tick).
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

// --- Wiring (fail on main) ---
const page = read("app/page.tsx");
assert(/Magneto — v0\.18\.0/.test(page) && page.includes("web v0.18.0"), "title v1.55");
assert(page.includes('import PowerPeakLine from "./power-peak-line"'), "page imports PowerPeakLine");
const cardStart = page.indexOf("<h2 style={label}>Mystique power</h2>");
const cardEnd = cardStart >= 0 ? page.indexOf("</section>", cardStart) : -1;
const card = cardStart >= 0 && cardEnd > cardStart ? page.slice(cardStart, cardEnd) : "";
assert(card.includes("<PowerPeakLine muted={!power.ok} />"), "peak line inside the Mystique power card, muted = !power.ok");
const ternEnd = card.indexOf("</p>\n        )}");
const peakAt = card.indexOf("<PowerPeakLine");
assert(ternEnd > 0 && peakAt > ternEnd, "peak line after (outside) the power.ok ? … : … branch");
const eurhAt = card.indexOf("formatPowerEurPerHour(");
assert(eurhAt > 0 && peakAt > eurhAt, "peak line below the €/h line");
assert(!page.includes("fetchMystiquePowerPeak"), "server page never fetches the peak (not on the 12 s render)");
assert(!read("app/auto-refresh.tsx").toLowerCase().includes("peak"), "AutoRefresh (12 s tick) knows nothing about the peak");

const comp = read("app/power-peak-line.tsx");
assert(comp.startsWith('"use client"'), "power-peak-line is a client component");
assert(comp.includes('fetch("/api/peak", { cache: "no-store" })'), "component fetches /api/peak no-store");
assert(/createIngestPoller\(\{[\s\S]*?intervalMs: PEAK_POLL_MS/.test(comp), "own poller with PEAK_POLL_MS");
assert(comp.includes("isHidden: () => document.hidden"), "poller paused while hidden");
assert(comp.includes('addEventListener("visibilitychange"'), "resumes on visibilitychange");
assert(comp.includes("createApplyGate()") && (comp.match(/if \(!gate\.isCurrent\(id\)\) return;/g) || []).length === 2, "apply gate drops stale responses (success and error paths)");
assert(!/innerHTML|dangerouslySetInnerHTML/.test(comp), "no innerHTML in the peak line");
assert(!/#ef4444|C_RED|color: *"red"/.test(comp), "never red");

const route = read("app/api/peak/route.ts");
assert(route.includes("fetchMystiquePowerPeak") && route.includes('"Cache-Control": "no-store"'), "/api/peak proxy, no-store");
const magneto = read("lib/magneto.ts");
assert(magneto.includes('bearerFetch("/telemetry/mystique/power/peak")'), "lib/magneto fetches /telemetry/mystique/power/peak");
assert(/res\.status === 503[\s\S]{0,80}no peak yet/.test(magneto), "503 → 'no peak yet'");
assert(/res\.status === 401[\s\S]{0,80}peak unavailable/.test(magneto), "401 → 'peak unavailable'");
assert(read(".github/workflows/ci.yml").includes("node scripts/check-peak.mjs"), "CI runs check-peak");
const pkg = JSON.parse(read("package.json") || "{}");
assert(pkg.version === "0.18.0", "package stays 0.12.0");

// --- Model + cadence (real code) ---
let peak = null;
let ingest = null;
try {
  peak = await import(pathToFileURL(path.join(root, "lib/peak.mjs")).href);
} catch {
  assert(false, "lib/peak.mjs loads");
}
try {
  ingest = await import(pathToFileURL(path.join(root, "lib/ingest.mjs")).href);
} catch {
  assert(false, "lib/ingest.mjs loads");
}

if (peak) {
  const f = peak.formatPeakW;
  assert(f(845) === "845 W", "845 → 845 W");
  assert(f(0) === "0 W", "0 → 0 W");
  assert(f(999.4) === "999 W", "999.4 → 999 W");
  assert(f(999.6) === "1.0 kW", "999.6 → 1.0 kW (rounds to 1000)");
  assert(f(1000) === "1.0 kW", "1000 → 1.0 kW");
  assert(f(3184) === "3.2 kW", "3184 → 3.2 kW");
  assert(f(10000) === "10.0 kW", "10000 → 10.0 kW");
  assert(f(NaN) === null && f(Infinity) === null && f(-1) === null && f("3000") === null && f(null) === null, "invalid → null");

  const ok = { ok: true, data: { peak_w: 3184, hhmm: "19:41", peak_at: "2026-10-15T19:41:05+01:00" } };
  const a = peak.buildPeakLine(ok, { muted: false });
  assert(a.text === "Peak today 3.2 kW at 19:41", "fresh text");
  assert(a.title === "2026-10-15T19:41:05+01:00" && !a.dash, "tooltip = peak_at");
  assert(a.opacity === peak.OPACITY_FRESH && peak.OPACITY_FRESH === 0.65, "fresh opacity 0.65");
  const m = peak.buildPeakLine(ok, { muted: true });
  assert(m.text === a.text && m.opacity === peak.OPACITY_MUTED && peak.OPACITY_MUTED < 0.65, "stale/offline: same text, more muted");
  const w = peak.buildPeakLine({ ok: true, data: { peak_w: 845, hhmm: "07:12" } });
  assert(w.text === "Peak today 845 W at 07:12", "W text");
  const none = peak.buildPeakLine({ ok: false, error: "no peak yet" });
  assert(none.text === "Peak today —" && none.dash && none.title === "no peak yet", "503 → dash");
  const e401 = peak.buildPeakLine({ ok: false, error: "peak unavailable" });
  assert(e401.text === "Peak today —" && e401.title === "peak unavailable", "401/err → dash, title error");
  assert(peak.buildPeakLine(null).text === "Peak today —", "loading → dash");
  assert(peak.buildPeakLine({ ok: true, data: { peak_w: 3000, hhmm: "7:5" } }).dash, "bad hhmm → dash");
  assert(peak.buildPeakLine({ ok: true, data: { peak_w: "3000", hhmm: "07:05" } }).dash, "string peak_w → dash");
  assert(peak.PEAK_POLL_MS === 60000, "PEAK_POLL_MS 60 s");
}

if (peak && ingest) {
  // fake timers
  let now = 0;
  let timers = [];
  const setT = (fn, ms) => {
    const id = Symbol();
    timers.push({ id, at: now + ms, fn });
    return id;
  };
  const clearT = (id) => {
    timers = timers.filter((t) => t.id !== id);
  };
  async function advance(ms) {
    const end = now + ms;
    for (;;) {
      timers.sort((x, y) => x.at - y.at);
      const t = timers[0];
      if (!t || t.at > end) break;
      timers.shift();
      now = t.at;
      await t.fn();
    }
    now = end;
  }
  let calls = 0;
  let hidden = false;
  const p = ingest.createIngestPoller({
    fetchFn: async () => {
      calls++;
    },
    intervalMs: peak.PEAK_POLL_MS,
    isHidden: () => hidden,
    setTimeoutFn: setT,
    clearTimeoutFn: clearT,
  });
  await p.start();
  assert(calls === 1, "cadence: 1 fetch at t=0");
  for (const t of [12, 24, 36, 48]) {
    await advance(12000);
    if (t < 60) assert(calls === 1, `cadence: still 1 at ${t} s (no 12 s tick)`);
  }
  await advance(12000); // 60 s
  assert(calls === 2, "cadence: 2nd fetch at 60 s");
  await advance(60000);
  assert(calls === 3, "cadence: 3rd fetch at 120 s");
  hidden = true;
  await advance(180000);
  assert(calls === 3, "cadence: hidden → no fetch");
  p.stop();
  hidden = false;
  const p2 = ingest.createIngestPoller({
    fetchFn: async () => {
      calls++;
    },
    intervalMs: peak.PEAK_POLL_MS,
    isHidden: () => hidden,
    setTimeoutFn: setT,
    clearTimeoutFn: clearT,
  });
  await p2.start();
  assert(calls === 4, "cadence: visible again → immediate fetch");
  p2.stop();
}

if (fails.length) {
  console.error(`check-peak: ${fails.length} of ${n} asserts FAILED`);
  process.exit(1);
}
console.log(`OK check-peak.mjs (${n} asserts)`);

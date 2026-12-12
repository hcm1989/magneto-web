#!/usr/bin/env node
/** CI: v0.86 7-day bars — wiring (fail-on-main) + model + 5 min poll (not 12 s). */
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
process.on("beforeExit", () => {
  if (fails.length) {
    console.error(`check-days: ${fails.length} of ${n} asserts FAILED`);
    process.exit(1);
  }
});

// --- Wiring (fail on main) ---
const pagePath = path.join(root, "app/page.tsx");
assert(fs.existsSync(pagePath), "app/page.tsx present");
const page = fs.readFileSync(pagePath, "utf8");
assert(page.includes("EnergyDaysStrip"), "page mounts EnergyDaysStrip");
assert(
  /<EnergyHoursStrip[\s\S]*?<EnergyDaysStrip\s*\/>[\s\S]*?<IngestHealthLine/.test(page),
  "days after hours before ingest",
);
assert(/Magneto — v0\.23\.0/.test(page), "title v1.55");
assert(page.includes("web v0.23.0"), "cite web v0.23.0");

const magneto = fs.readFileSync(path.join(root, "lib/magneto.ts"), "utf8");
assert(
  magneto.includes("/telemetry/mystique/energy/days?days=7"),
  "magneto.ts hits /energy/days?days=7",
);
assert(magneto.includes("fetchMystiqueEnergyDays"), "fetchMystiqueEnergyDays export");
// v1.39: the 30-day view asks for exactly days=31 (30 completed days + today); no other literal.
assert(magneto.includes("/telemetry/mystique/energy/days?days=31"), "magneto.ts hits /energy/days?days=31 (30 d view)");
assert(!/energy\/days\?days=(?!(?:7|31)\b)/.test(magneto), "magneto.ts: only days=7 / days=31 literals");

const routePath = path.join(root, "app/api/days/route.ts");
assert(fs.existsSync(routePath), "app/api/days/route.ts present");
const route = fs.readFileSync(routePath, "utf8");
assert(route.includes("fetchMystiqueEnergyDays"), "api/days proxies fetch");

const stripPath = path.join(root, "app/energy-days-strip.tsx");
assert(fs.existsSync(stripPath), "energy-days-strip.tsx present");
const strip = fs.readFileSync(stripPath, "utf8");
assert(strip.includes('data-energy-days="1"'), "strip marker");
assert(strip.includes("DAYS_POLL_MS"), "uses DAYS_POLL_MS");
assert(strip.includes("createIngestPoller"), "own poller");
assert(strip.includes("createApplyGate"), "stale gate");
assert(strip.includes("visibilitychange"), "visibility wake");
assert(!strip.includes("AUTO_REFRESH") && !strip.includes("12_000") && !strip.includes("12000"), "no 12s hook in strip");
assert(strip.includes("data-partial-marker") || strip.includes("marker"), "partial marker");

const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
assert(pkg.version === "0.23.0", "package stays 0.12.0");

const daysPath = path.join(root, "lib/days.mjs");
assert(fs.existsSync(daysPath), "lib/days.mjs present");

const {
  SCALE_FLOOR,
  SCALE_STEP,
  DAYS_POLL_MS,
  PARTIAL_OPACITY,
  buildDayBarModel,
  scaleMaxKwh,
  weekdayShort,
  tooltipFor,
  UNAVAILABLE,
} = await import(pathToFileURL(daysPath).href);

assert(SCALE_FLOOR === 5.0, "floor 5");
assert(SCALE_STEP === 2.5, "step 2.5");
assert(DAYS_POLL_MS === 300_000, "cadence: DAYS_POLL_MS is 300000 not 12000");
assert(PARTIAL_OPACITY === 0.4, "partial opacity 0.4");

// Weekday short names (Lisbon)
assert(weekdayShort("2026-10-12") === "Mon", "Mon");
assert(weekdayShort("2026-10-13") === "Tue", "Tue");
assert(weekdayShort("2026-10-14") === "Wed", "Wed");
// v0.87 riders (Benje): weekday from getUTCDay on the date string; impossible dates → em dash
assert(weekdayShort("2026-02-30") === "—", "rider: impossible 2026-02-30 → —");
assert(weekdayShort("2026-13-01") === "—", "rider: impossible month 13 → —");
assert(weekdayShort("2025-02-29") === "—", "rider: non-leap 02-29 → —");
assert(weekdayShort("2024-02-29") === "Thu", "rider: leap 2024-02-29 Thu");
assert(weekdayShort("2026-03-29") === "Sun", "rider: DST day Sun");
assert(weekdayShort("2026-10-25") === "Sun", "rider: DST end Sun");
{
  const src = fs.readFileSync(daysPath, "utf8");
  const body = src.slice(src.indexOf("export function weekdayShort"), src.indexOf("export function tooltipFor"));
  assert(body.includes("getUTCDay") && !body.includes("Intl.DateTimeFormat"), "rider: weekday via getUTCDay, no Intl");
}

const sc = scaleMaxKwh([0.3, 1.2]);
assert(sc.maxY === 5.0 && sc.label === "5.0 kWh", "floor when under 5");
const sc2 = scaleMaxKwh([6.1]);
assert(sc2.maxY === 7.5 && sc2.label === "7.5 kWh", "step 2.5 → 7.5");
const sc3 = scaleMaxKwh([10]);
assert(sc3.maxY === 10.0, "exact step stays");

const sample = {
  tz: "Europe/Lisbon",
  as_of: "2026-10-14T19:00:00+01:00",
  days_requested: 7,
  days: [
    { day: "2026-10-08", day_start: "…", wh: 12000, kwh: 12.0, partial: false, dst_hours: 24, today: false, in_progress: false },
    { day: "2026-10-09", day_start: "…", wh: null, kwh: null, partial: true, dst_hours: 24, today: false, in_progress: false },
    { day: "2026-10-10", day_start: "…", wh: 5000, kwh: 5.0, partial: true, dst_hours: 24, today: false, in_progress: false },
    { day: "2026-10-11", day_start: "…", wh: 8000, kwh: 8.0, partial: false, dst_hours: 24, today: false, in_progress: false },
    { day: "2026-10-12", day_start: "…", wh: 9000, kwh: 9.0, partial: false, dst_hours: 24, today: false, in_progress: false },
    { day: "2026-10-13", day_start: "…", wh: 7000, kwh: 7.0, partial: false, dst_hours: 25, today: false, in_progress: false },
    { day: "2026-10-14", day_start: "…", wh: 3000, kwh: 3.0, partial: true, dst_hours: 24, today: true, in_progress: true },
  ],
};

const m = buildDayBarModel(sample);
assert(m.ok, "model ok");
assert(m.bars.length === 7, "7 bars");
assert(m.maxY === 12.5, "scale max 12.5 from 12.0");
const nullBar = m.bars[1];
assert(nullBar.empty && nullBar.kwh == null, "null day empty");
assert(nullBar.tooltip === "Fri 9 Oct · no data", "v0.95 null tooltip: " + nullBar.tooltip);
const partialBar = m.bars[2];
assert(partialBar.partial && partialBar.marker && partialBar.opacity === 0.4, "partial marker+opacity");
assert(partialBar.tooltip === "Sat 10 Oct · 5.0 kWh · partial", "v0.95 partial tip: " + partialBar.tooltip);
const todayBar = m.bars[6];
assert(todayBar.in_progress && todayBar.opacity === 1, "today bright");
assert(/^\w{3} \d{1,2} \w{3} · today · \d+\.\d kWh so far$/.test(todayBar.tooltip), "v1.05 today tip: " + todayBar.tooltip);
const dstBar = m.bars[5];
assert(dstBar.tooltip.includes("25 h day"), "DST in tooltip");
assert(dstBar.tooltip.startsWith("Tue 13 Oct · 7.0 kWh"), "v0.95 DST tip date+kWh: " + dstBar.tooltip);
assert(m.bars[0].label === "Thu", "label Thu");
assert(m.axisLabels.length === 7, "7 axis labels");

const tip = tooltipFor({ day: "2026-03-29", kwh: 4.5, dst_hours: 23 });
assert(tip === "Sun 29 Mar · 4.5 kWh · 23 h day (clocks forward)", "v1.05 spring DST tip: " + tip);

assert(!buildDayBarModel(null).ok && buildDayBarModel(null).errorLine === UNAVAILABLE, "null api");
assert(
  !buildDayBarModel(null, { message: "days unavailable" }).ok,
  "err model",
);

// Import poller from ingest for cadence test (strip reuses it with DAYS_POLL_MS)
const { createIngestPoller, createApplyGate } = await import(
  pathToFileURL(path.join(root, "lib/ingest.mjs")).href
);

const gate = createApplyGate();
const id1 = gate.start();
const id2 = gate.start();
assert(!gate.isCurrent(id1) && gate.isCurrent(id2), "apply gate");

// Fake timers: fetches at 0 / 5 / 10 min, NOT on the 12 s tick
{
  const hits = [];
  let now = 0;
  /** @type {{ fn: Function, at: number, id: number }[]} */
  const timers = [];
  const setTimeoutFn = (fn, ms) => {
    const id = timers.length;
    timers.push({ fn, at: now + ms, id });
    return id;
  };
  const clearTimeoutFn = (id) => {
    if (typeof id === "number" && timers[id]) timers[id] = null;
  };
  const poller = createIngestPoller({
    fetchFn: async () => {
      hits.push(now);
    },
    intervalMs: DAYS_POLL_MS,
    isHidden: () => false,
    setTimeoutFn,
    clearTimeoutFn,
  });
  await poller.start();
  assert(hits.length === 1 && hits[0] === 0, "cadence: fetch at t=0");

  async function advance(ms) {
    const target = now + ms;
    while (true) {
      const due = timers
        .filter((t) => t && t.at <= target)
        .sort((a, b) => a.at - b.at);
      if (!due.length) {
        now = target;
        break;
      }
      const next = due[0];
      now = next.at;
      timers[next.id] = null;
      await next.fn();
    }
  }

  await advance(12_000);
  assert(hits.length === 1, "cadence: no fetch at 12 s");
  await advance(300_000 - 12_000); // → 5 min
  assert(hits.length === 2 && hits[1] === 300_000, "cadence: fetch at 5 min");
  await advance(300_000); // → 10 min
  assert(hits.length === 3 && hits[2] === 600_000, "cadence: fetch at 10 min");
  await advance(12_000); // → 10m12s
  assert(hits.length === 3, "cadence: still no fetch at 10m12s");
  // Interval must be 5 min: a 12 s mutation would have fetched at t=12s above.
  assert(DAYS_POLL_MS === 300_000 && DAYS_POLL_MS !== 12_000, "cadence: interval not 12s");
  poller.stop();
}

// Mutation-check key asserts: floor/step constants wired into scale
{
  const src = fs.readFileSync(daysPath, "utf8");
  assert(/SCALE_FLOOR\s*=\s*5/.test(src), "mutation: SCALE_FLOOR=5 in source");
  assert(/SCALE_STEP\s*=\s*2\.5/.test(src), "mutation: SCALE_STEP=2.5 in source");
  assert(/DAYS_POLL_MS\s*=\s*300_000/.test(src), "mutation: DAYS_POLL_MS=300_000");
  assert(strip.includes("/api/days"), "mutation: strip fetches /api/days");
  assert(page.includes("<EnergyDaysStrip"), "mutation: page JSX EnergyDaysStrip");
}

if (!fails.length) console.log(`ok ${n} checks`);

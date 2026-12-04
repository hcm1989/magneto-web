#!/usr/bin/env node
/** CI: wiring guards first (fail-on-main), then behavioural lib/hours.mjs fixtures. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
let n = 0;
function assert(cond, msg) {
  n++;
  if (!cond) {
    console.error("FAIL:", msg);
    process.exit(1);
  }
}

// --- Wiring ---
const pagePath = path.join(root, "app/page.tsx");
assert(fs.existsSync(pagePath), "app/page.tsx present");
const page = fs.readFileSync(pagePath, "utf8");
assert(page.includes("energySnap.then((e) => e.hours)"), "page fetches energy hours (v1.20: via the energy snapshot)");
assert(page.includes("EnergyHoursStrip"), "page mounts EnergyHoursStrip");
assert(
  /Mystique energy Today[\s\S]*?<EnergyHoursStrip\s+hours=\{energyHours\}\s*\/>/.test(page),
  "strip under Mystique energy Today line",
);
assert(/<h1[\s\S]*?Magneto — v0\.21\.0/.test(page), "h1 v1.55");
const magneto = fs.readFileSync(path.join(root, "lib/magneto.ts"), "utf8");
assert(magneto.includes("/telemetry/mystique/energy/hours"), "magneto.ts hits /energy/hours");
assert(page.includes("Magneto — v0.21.0"), "title v1.55");
assert(
  page.includes("section[data-bill-alert]") && page.includes("saturate(0.22)"),
  "silent saturate + bill exemption still present",
);
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
assert(pkg.version === "0.21.0", "package stays 0.12.0");
const hoursPath = path.join(root, "lib/hours.mjs");
assert(fs.existsSync(hoursPath), "lib/hours.mjs present");
const stripPath = path.join(root, "app/energy-hours-strip.tsx");
assert(fs.existsSync(stripPath), "energy-hours-strip.tsx present");
const strip = fs.readFileSync(stripPath, "utf8");
assert(strip.includes('data-energy-hours="1"'), "strip marker");
assert(strip.includes("try"), "strip try/catch");
assert(strip.includes("data-axis-pct") || strip.includes("pct"), "axis pct positioning");
assert(!strip.includes("space-between"), "no space-between axis");

const {
  listHourStarts,
  scaleMaxKwh,
  buildBarModel,
  tooltipFor,
  axisLabelSlots,
  PARTIAL_OPACITY,
  LIVE_OPACITY,
  resolveTz,
} = await import(pathToFileURL(hoursPath).href);

assert(listHourStarts("2026-03-29").length === 23, "spring 23");
assert(listHourStarts("2026-10-25").length === 25, "fall 25");
assert(listHourStarts("2026-10-10").length === 24, "normal 24");

// Axis label positions for 23/24/25
for (const [day, len] of [
  ["2026-03-29", 23],
  ["2026-10-10", 24],
  ["2026-10-25", 25],
]) {
  const frame = listHourStarts(day);
  assert(frame.length === len, `frame ${day}`);
  const slots = axisLabelSlots(frame);
  assert(slots.some((s) => s.label === "00" && s.idx === 0 && s.pct === 0), `${day} 00 at 0%`);
  for (const h of ["06", "12", "18"]) {
    const s = slots.find((x) => x.label === h);
    assert(s, `${day} has ${h}`);
    const expectIdx = frame.findIndex((x) => x.includes(`T${h}:`));
    assert(s.idx === expectIdx, `${day} ${h} idx`);
    assert(Math.abs(s.pct - (expectIdx / len) * 100) < 1e-9, `${day} ${h} pct`);
  }
  const m = buildBarModel({
    tz: "Europe/Lisbon",
    today: { day, buckets: [{ start: frame[0], kwh: 0.1, wh: 100, partial: false, in_progress: true }] },
  });
  assert(m.ok && Array.isArray(m.axisLabels) && m.axisLabels[0].pct === 0, `${day} model axis`);
}

const morning = buildBarModel({
  tz: "Europe/Lisbon",
  today: {
    day: "2026-10-10",
    buckets: [
      { start: "2026-10-10T00:00:00+01:00", kwh: 0.1, wh: 100, partial: true, in_progress: false },
      { start: "2026-10-10T08:00:00+01:00", kwh: 0.3, wh: 280, partial: false, in_progress: true },
    ],
  },
});
assert(morning.ok && morning.bars.length === 24, "morning 24");
assert(morning.bars.filter((b) => b.future).length >= 10, "future empties");

assert(scaleMaxKwh([0.1, 0.3]).label === "1.0 kWh", "floor");
assert(scaleMaxKwh([1.2]).label === "1.5 kWh", "1.5");

// DST fold: each 01:00 hour in its own offset (v0.96 exact)
const dst = buildBarModel({
  tz: "Europe/Lisbon",
  today: {
    day: "2026-10-25",
    buckets: [
      { start: "2026-10-25T01:00:00+01:00", kwh: 0.2, wh: 200, partial: false, in_progress: false },
      { start: "2026-10-25T01:00:00+00:00", kwh: 0.1, wh: 100, partial: false, in_progress: true },
    ],
  },
});
assert(dst.ok && dst.bars.length === 25, "dst 25");
const foldTips = dst.bars.filter((b) => b.start.includes("T01:")).map((b) => b.tooltip);
assert(
  JSON.stringify(foldTips) === JSON.stringify(["01:00–02:00 (+01:00) · 200 Wh", "01:00–02:00 (+00:00) · 100 Wh so far"]),
  "v0.96 fold tooltips exact (own offset each) " + JSON.stringify(foldTips),
);

// Clamp negative kwh
const neg = buildBarModel({
  tz: "Europe/Lisbon",
  today: {
    day: "2026-10-10",
    buckets: [
      { start: "2026-10-10T08:00:00+01:00", kwh: -0.5, wh: 0, partial: false, in_progress: true },
    ],
  },
});
assert(neg.ok && neg.bars.find((b) => b.in_progress).kwh === 0, "clamp negative kwh");
assert(neg.bars.find((b) => b.in_progress).heightPct >= 0, "no negative height");

// Malformed: null bucket, unknown tz, bad start — must not throw; Today card path stays ok
assert(resolveTz("Mars/Olympus") === "Europe/Lisbon", "bad tz → Lisbon");
const lastNull = buildBarModel({
  tz: "Europe/Lisbon",
  today: { day: "2026-10-10", buckets: [{ start: "2026-10-10T00:00:00+01:00", kwh: 0.1 }, null] },
});
assert(lastNull.ok && lastNull.bars.length === 24, "null bucket ok");
const badTz = buildBarModel({
  tz: "Mars/Olympus",
  today: { day: "2026-10-10", buckets: [] },
});
assert(badTz.ok && badTz.bars.length === 24, "unknown tz ok");
const badStart = buildBarModel({
  tz: "Europe/Lisbon",
  today: {
    day: "2026-10-10",
    buckets: [{ start: 7, kwh: 0.1, in_progress: true }],
  },
});
assert(badStart.ok && badStart.bars.length === 24, "malformed start ok");

const err = buildBarModel(null, { message: "hours unavailable" });
assert(err.ok === false && err.errorLine === "hours unavailable", "error line");

console.log(`OK check-hours.mjs (${n} asserts)`);

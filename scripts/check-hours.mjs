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

// --- Wiring (must fail on ada4373 before / without hours.mjs) ---
const pagePath = path.join(root, "app/page.tsx");
assert(fs.existsSync(pagePath), "app/page.tsx present");
const page = fs.readFileSync(pagePath, "utf8");
assert(page.includes("fetchMystiqueEnergyHours"), "page fetches energy hours");
assert(page.includes("EnergyHoursStrip"), "page mounts EnergyHoursStrip");
assert(
  /Mystique energy Today[\s\S]*?<EnergyHoursStrip\s+hours=\{energyHours\}\s*\/>/.test(page),
  "strip under Mystique energy Today line",
);
const magneto = fs.readFileSync(path.join(root, "lib/magneto.ts"), "utf8");
assert(
  magneto.includes("/telemetry/mystique/energy/hours"),
  "magneto.ts hits /energy/hours",
);
assert(magneto.includes("fetchMystiqueEnergyHours"), "magneto exports fetchMystiqueEnergyHours");
assert(page.includes("Magneto — v0.81"), "title v0.81");
assert(/<h1[\s\S]*?Magneto — v0\.81/.test(page), "h1 v0.81");
assert(!/for\s*\(.*24.*\).*bar/i.test(page), "no hard-coded 24 loop in page");
assert(
  !/energyToday[\s\S]{0,200}data-bill-alert/.test(page),
  "no bill-alert on today",
);
assert(
  page.includes("section[data-bill-alert]") && page.includes("saturate(0.22)"),
  "silent saturate + bill exemption still present",
);
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
assert(pkg.version === "0.12.0", "package stays 0.12.0");
const hoursPath = path.join(root, "lib/hours.mjs");
assert(fs.existsSync(hoursPath), "lib/hours.mjs present");
const stripPath = path.join(root, "app/energy-hours-strip.tsx");
assert(fs.existsSync(stripPath), "energy-hours-strip.tsx present");
const strip = fs.readFileSync(stripPath, "utf8");
assert(strip.includes('data-energy-hours="1"'), "strip marker");
assert(strip.includes('role="img"'), "a11y role");
assert(strip.includes('from "@/lib/hours.mjs"') || strip.includes("buildBarModel"), "strip uses hours model");

// --- Behavioural (pure renderer) ---
const {
  listHourStarts,
  scaleMaxKwh,
  buildBarModel,
  tooltipFor,
  PARTIAL_OPACITY,
  LIVE_OPACITY,
} = await import(pathToFileURL(hoursPath).href);

const spring = listHourStarts("2026-03-29");
assert(spring.length === 23, "spring 23 hours");
assert(!spring.some((s) => s.includes("T01:")), "spring no 01:00");
assert(spring[0] === "2026-03-29T00:00:00+00:00", "spring midnight");
assert(spring[1] === "2026-03-29T02:00:00+01:00", "spring jump to 02");

const fall = listHourStarts("2026-10-25");
assert(fall.length === 25, "fall 25 hours");
assert(fall.includes("2026-10-25T01:00:00+01:00"), "fall 01+01");
assert(fall.includes("2026-10-25T01:00:00+00:00"), "fall 01+00");

const normal = listHourStarts("2026-10-10");
assert(normal.length === 24, "normal 24");

const morningApi = {
  tz: "Europe/Lisbon",
  today: {
    day: "2026-10-10",
    buckets: [
      { start: "2026-10-10T00:00:00+01:00", kwh: 0.1, wh: 100, partial: true, in_progress: false },
      { start: "2026-10-10T08:00:00+01:00", kwh: 0.3, wh: 280, partial: false, in_progress: true },
    ],
  },
};
const morning = buildBarModel(morningApi);
assert(morning.ok && morning.bars.length === 24, "morning full frame 24");
assert(morning.bars.filter((b) => b.future).length >= 10, "morning future empties");
assert(morning.bars.find((b) => b.in_progress)?.opacity === LIVE_OPACITY, "live opacity");
assert(
  morning.bars.find((b) => b.start.includes("T00:00"))?.opacity === PARTIAL_OPACITY,
  "partial dim",
);

assert(scaleMaxKwh([0.1, 0.3]).label === "1.0 kWh", "scale floor 1.0");
assert(scaleMaxKwh([1.2]).label === "1.5 kWh", "scale 1.5");

const tip = tooltipFor(
  { start: "2026-10-10T14:00:00+01:00", kwh: 0.1, partial: true, in_progress: false },
  "2026-10-10T15:00:00+01:00",
);
assert(tip.includes("0.1 kWh"), "tooltip API 0.1");
assert(tip.includes("partial"), "tooltip partial");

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
assert(dst.ok && dst.bars.length === 25, "dst 25 bars");
const tips = dst.bars.filter((b) => b.start.includes("T01:")).map((b) => b.tooltip);
assert(tips.some((t) => t.includes("+01:00")) && tips.some((t) => t.includes("+00:00")), "dst tips");

const err = buildBarModel(null, { message: "hours unavailable" });
assert(err.ok === false && err.errorLine === "hours unavailable", "error line");
assert(err.bars.length === 0, "error no bars");

console.log(`OK check-hours.mjs (${n} asserts)`);

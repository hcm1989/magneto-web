#!/usr/bin/env node
/** CI: behavioural checks on REAL lib/hours.mjs + scan sources. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  listHourStarts,
  scaleMaxKwh,
  buildBarModel,
  tooltipFor,
  PARTIAL_OPACITY,
  LIVE_OPACITY,
} from "../lib/hours.mjs";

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

// --- DST frames ---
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

// --- merge full frame; morning future empty ---
const morningApi = {
  tz: "Europe/Lisbon",
  today: {
    day: "2026-10-10",
    buckets: [
      {
        start: "2026-10-10T00:00:00+01:00",
        kwh: 0.1,
        wh: 100,
        partial: true,
        in_progress: false,
      },
      {
        start: "2026-10-10T08:00:00+01:00",
        kwh: 0.3,
        wh: 280,
        partial: false,
        in_progress: true,
      },
    ],
  },
};
const morning = buildBarModel(morningApi);
assert(morning.ok === true, "morning ok");
assert(morning.bars.length === 24, "morning full 24 frame");
const fut = morning.bars.filter((b) => b.future);
assert(fut.length >= 10, "morning has future empty slots");
assert(
  morning.bars.find((b) => b.start.endsWith("T08:00:00+01:00")).in_progress,
  "in_progress live",
);
assert(
  morning.bars.find((b) => b.start.endsWith("T00:00:00+01:00")).partial &&
    morning.bars.find((b) => b.start.endsWith("T00:00:00+01:00")).opacity ===
      PARTIAL_OPACITY,
  "partial dimmed",
);
assert(
  morning.bars.find((b) => b.in_progress).opacity === LIVE_OPACITY,
  "in_progress not dimmed",
);

// DST 25 merge + tooltip offsets
const dstApi = {
  tz: "Europe/Lisbon",
  today: {
    day: "2026-10-25",
    buckets: [
      {
        start: "2026-10-25T01:00:00+01:00",
        kwh: 0.2,
        wh: 200,
        partial: false,
        in_progress: false,
      },
      {
        start: "2026-10-25T01:00:00+00:00",
        kwh: 0.1,
        wh: 100,
        partial: false,
        in_progress: true,
      },
    ],
  },
};
const dst = buildBarModel(dstApi);
assert(dst.bars.length === 25, "DST model 25 bars");
const tips = dst.bars.filter((b) => b.start.includes("T01:")).map((b) => b.tooltip);
assert(tips.some((t) => t.includes("+01:00")), "tooltip +01");
assert(tips.some((t) => t.includes("+00:00")), "tooltip +00");

// scale
assert(scaleMaxKwh([0.1, 0.3, 0.2]).label === "1.0 kWh", "floor 1.0");
assert(scaleMaxKwh([1.2]).label === "1.5 kWh", "1.2 → 1.5");

// tooltip uses API kwh (0.1)
const tip = tooltipFor(
  { start: "2026-10-10T14:00:00+01:00", kwh: 0.1, partial: true, in_progress: false },
  "2026-10-10T15:00:00+01:00",
);
assert(tip.includes("0.1 kWh"), "tooltip API 0.1");
assert(tip.includes("partial"), "tooltip partial");

// errors strip-local
const err = buildBarModel(null, { message: "hours unavailable" });
assert(err.ok === false && err.errorLine === "hours unavailable", "error line");
assert(err.bars.length === 0, "error no bars");

// source guards
const page = fs.readFileSync(path.join(root, "app/page.tsx"), "utf8");
assert(page.includes("EnergyHoursStrip"), "page mounts strip");
assert(page.includes("Magneto — v0.81"), "title v0.81");
assert(!/for\s*\(.*24.*\).*bar/i.test(page), "no hard-coded 24 loop in page");
assert(!page.includes('data-bill-alert') || !/energyToday[\s\S]{0,200}data-bill-alert/.test(page), "no bill-alert on today");
const silent = page.includes("section[data-bill-alert]") && page.includes("saturate(0.22)");
assert(silent, "silent saturate + bill exemption still present");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
assert(pkg.version === "0.12.0", "package stays 0.12.0");
const strip = fs.readFileSync(path.join(root, "app/energy-hours-strip.tsx"), "utf8");
assert(strip.includes('data-energy-hours="1"'), "strip marker");
assert(strip.includes('role="img"'), "a11y role");

console.log(`OK check-hours.mjs (${n} asserts)`);

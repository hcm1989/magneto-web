#!/usr/bin/env node
/** CI: exercise the REAL lib/eurh.mjs helper (no copies). */
import {
  EDP_ENERGY_EUR_PER_KWH,
  formatPowerEurPerHour,
  powerEurPerHourTooltip,
} from "../lib/eurh.mjs";

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exit(1);
  }
}

assert(EDP_ENERGY_EUR_PER_KWH === 0.1638, "constant === 0.1638");
assert(
  powerEurPerHourTooltip() === "energy only, 0.1638 €/kWh, no VAT/fixed",
  "tooltip",
);
assert(formatPowerEurPerHour(220) === "≈ €0.036/h", "220 W");
assert(formatPowerEurPerHour(0) === "≈ €0.000/h", "0 W");
assert(formatPowerEurPerHour(3450) === "≈ €0.565/h", "3450 W");
assert(formatPowerEurPerHour(1) === "≈ €0.000/h", "1 W");
// half-up at 36.5 milli-€ → 37 → €0.037/h
const wHalf = (36.5 * 10000) / 1638;
assert(formatPowerEurPerHour(wHalf) === "≈ €0.037/h", "half-up milli " + wHalf);
assert(formatPowerEurPerHour(-1) === null, "-1");
assert(formatPowerEurPerHour(NaN) === null, "NaN");
assert(formatPowerEurPerHour(Infinity) === null, "Infinity");
assert(formatPowerEurPerHour(-Infinity) === null, "-Infinity");
console.log("check-eurh: ok");

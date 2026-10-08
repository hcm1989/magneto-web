#!/usr/bin/env node
/** CI: exercise REAL lib/billcard.mjs + scan sources (no copies of logic). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  MINUS,
  addOneDayYmd,
  formatDayShort,
  formatKwh,
  formatEur,
  formatSignedKwh,
  formatSignedEur,
  pendingCopy,
  statusCopy,
  selectBills,
  toneForBillCheck,
  toneForVerdict,
  BILL_CHECK_MS,
} from "../lib/billcard.mjs";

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

assert(BILL_CHECK_MS === 300_000, "BILL_CHECK_MS");
assert(MINUS === "\u2212", "U+2212 minus");

// date math
assert(addOneDayYmd("2026-10-31") === "2026-11-01", "31 Oct→1 Nov");
assert(addOneDayYmd("2026-12-31") === "2027-01-01", "31 Dec→1 Jan");
assert(addOneDayYmd("2026-09-10") === "2026-09-11", "10 Sep→11 Sep");
assert(formatDayShort("2026-10-11") === "11 Oct", "11 Oct");
assert(formatDayShort("2026-01-01") === "1 Jan", "1 Jan");

assert(
  pendingCopy({ end: "2026-10-10", status: "pending" }) ===
    "pending · waiting for the 11 Oct reading",
  "pending from end",
);
assert(
  pendingCopy({
    end: "2026-10-10",
    status: "pending",
    snap_end_plus_1: { date: "2026-10-11", wh: 1, t: "", late: false },
  }) === "pending · waiting for the 11 Oct reading",
  "pending from snap date",
);
assert(!pendingCopy({ end: "2026-10-10" }).includes("end+1"), "no end+1 wording");
assert(!pendingCopy({ end: "2026-10-10" }).includes("snapshot"), "no snapshot in pending");

// kWh / euros
assert(formatKwh(227) === "227", "kWh int");
assert(formatKwh(226.7) === "226.7", "kWh frac");
assert(formatSignedKwh(3) === "+3", "+3 kWh");
assert(formatSignedKwh(-2) === `${MINUS}2`, "−2 kWh");
assert(formatSignedKwh(0) === "0", "0 kWh");

assert(formatEur(45.96) === "€45.96", "45.96");
assert(formatEur(-0.33) === `${MINUS}€0.33`, "−0.33 abs form");
assert(formatEur(0) === "€0.00", "€0.00");
assert(formatSignedEur(0.49) === "+€0.49", "+€0.49");
assert(formatSignedEur(-0.33) === `${MINUS}€0.33`, "−€0.33");
assert(formatSignedEur(0) === "€0.00", "signed zero €0.00");
// float drift: 0.1+0.2 style value that is almost 0.3
assert(formatEur(0.1 + 0.2) === "€0.30", "0.1+0.2 cents");
assert(formatSignedEur(0.1 + 0.2) === "+€0.30", "signed 0.1+0.2");

assert(statusCopy({ status: "ok" }) === "ok", "status ok");
assert(statusCopy({ status: "partial" }) === "partial (late snapshot)", "partial");
assert(statusCopy({ status: "check" }) !== "wrong", "never wrong");
assert(toneForVerdict("within tolerance") === "green", "green");
assert(toneForVerdict("check") === "amber", "amber check");
assert(toneForBillCheck({ ok: false, error: "no bills yet (FastAPI 503)" }) === "grey", "grey");
assert(toneForBillCheck({ ok: false, error: "bills invalid (FastAPI 503)" }) === "amber", "amber invalid");
assert(toneForBillCheck({ ok: false, error: "unauthorized (check MAGNETO_API_TOKEN)" }) === "red", "401");
assert(toneForBillCheck({ ok: false, error: "bill-check timeout" }) === "red", "down");

const selected = selectBills([
  { start: "2026-01-01", end: "2026-01-31" },
  { start: "2026-08-11", end: "2026-09-10" },
  { start: "2026-07-01", end: "2026-07-31" },
  { start: "2026-06-01", end: "2026-06-30" },
]);
assert(selected.length === 3, "max 3");
assert(selected[0].end === "2026-09-10", "newest first");

// source scans
const files = [
  "lib/billcard.mjs",
  "app/bill-check-card.tsx",
  "app/api/bill-check/route.ts",
  "lib/magneto.ts",
  "app/page.tsx",
];
for (const f of files) {
  const fp = path.join(root, f);
  if (!fs.existsSync(fp)) continue;
  const src = fs.readFileSync(fp, "utf8");
  assert(!/\bwrong\b/i.test(src), `no wrong in ${f}`);
  if (f.includes("billcard") || f.includes("bill-check")) {
    assert(!/0\.1638/.test(src) || f.includes("check"), `no hardcode price in ${f}`);
    assert(!/0\.2833/.test(src), `no hardcode power price in ${f}`);
  }
}
// billcard must not hardcode prices
const bc = fs.readFileSync(path.join(root, "lib/billcard.mjs"), "utf8");
assert(!/0\.1638/.test(bc) && !/0\.2833/.test(bc), "billcard no prices");

console.log(`check-billcard: ok (${n} asserts)`);

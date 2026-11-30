#!/usr/bin/env node
/** CI: exercise REAL lib/billcard.mjs + scan sources (no copies of logic). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const B = await import("../lib/billcard.mjs");
const {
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
  C_RED,
} = B;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const MISSING = Symbol("missing");
function got(fn, ...args) {
  if (typeof fn !== "function") return MISSING;
  try {
    return fn(...args);
  } catch {
    return MISSING;
  }
}
let n = 0;
const newFails = [];
function assert(cond, msg) {
  n++;
  if (!cond) {
    console.error("FAIL:", msg);
    process.exit(1);
  }
}
function assertNew(cond, msg) {
  n++;
  if (!cond) {
    console.error("FAIL:", msg);
    newFails.push(msg);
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

// garbage ends last so they cannot push real bills off the 3-row card
const withGarbage = selectBills([
  { start: "2026-01-01", end: "not-a-date", label: "garbage" },
  { start: "2026-08-11", end: "2026-09-10", label: "aug" },
  { start: "2026-07-01", end: "2026-07-31", label: "jul" },
  { start: "2026-06-01", end: "2026-06-30", label: "jun" },
  { start: "2026-05-01", end: "bogus", label: "bad2" },
]);
assert(withGarbage.length === 3, "max 3 with garbage");
assert(withGarbage.every((b) => /^\d{4}-\d{2}-\d{2}$/.test(b.end)), "only valid ends in top 3");
assert(withGarbage[0].end === "2026-09-10", "newest valid first vs garbage");
assert(withGarbage.map((b) => b.label).join(",") === "aug,jul,jun", "garbage last");

assert(C_RED === "#f0a8a8", "cockpit C_RED");

// silent-mode exemption for bill warning lines (per-card filter + data-bill-alert)
const page = fs.readFileSync(path.join(root, "app/page.tsx"), "utf8");
assert(page.includes("section[data-bill-alert]"), "silent exemption selector");
assert(page.includes("mg-grid section"), "per-card silent mute");
assert(!/silent-cockpit #cockpit-cards \{ filter/.test(page), "no whole-cockpit silent filter");
const cardSrc = fs.readFileSync(path.join(root, "app/bill-check-card.tsx"), "utf8");
assert(cardSrc.includes("data-bill-alert"), "card sets data-bill-alert");

// source scans — no wrong anywhere in bill paths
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
}
// Hard-coded bill prices must not appear in card sources (scan ALWAYS — never skip via 'check' in path)
const priceFiles = [
  "lib/billcard.mjs",
  "app/bill-check-card.tsx",
  "app/api/bill-check/route.ts",
];
for (const f of priceFiles) {
  const src = fs.readFileSync(path.join(root, f), "utf8");
  assert(!/0\.1638/.test(src), `no hardcode energy price in ${f}`);
  assert(!/0\.2833/.test(src), `no hardcode power price in ${f}`);
}

// v0.79: one-decimal display (assert BEFORE title so fail-on-base cites display)
const pageSrc = fs.readFileSync(path.join(root, "app", "page.tsx"), "utf8");
const billSrc = fs.readFileSync(path.join(root, "lib", "billcard.mjs"), "utf8");
// Today line must force one decimal — base used bare {energyToday.today_kwh} → "Today 0 kWh"
assert(
  pageSrc.includes("Number(energyToday.today_kwh).toFixed(1)"),
  "Today toFixed(1) display",
);
assert(
  !/Today \{energyToday\.today_kwh\} kWh/.test(pageSrc),
  "Today not bare today_kwh (would show 0 not 0.0)",
);
assert(
  /Today \$\{Number\(energyToday\.today_kwh\)\.toFixed\(1\)\} kWh/.test(pageSrc) ||
    pageSrc.includes("Today {Number(energyToday.today_kwh).toFixed(1)} kWh"),
  "Today 0.1 kWh render path",
);
// Contract: 0.1 → "Today 0.1 kWh" (not "Today 0 kWh")
assert(
  `Today ${Number(0.1).toFixed(1)} kWh` === "Today 0.1 kWh",
  "Today 0.1 kWh string",
);
assert(`Today ${Number(0.1).toFixed(1)} kWh` !== "Today 0 kWh", "Today not integer 0");
// formatKwh must use toFixed(1) — base returned String(v) (passes for 0.1 by accident)
assert(/toFixed\(1\)/.test(billSrc), "formatKwh toFixed(1) in billcard.mjs");
assert(formatKwh(0.1) === "0.1", "formatKwh(0.1) === '0.1'");
assert(formatSignedKwh(0.1) === "+0.1", "bill delta +0.1 one decimal");
assert(formatSignedKwh(-0.2) === `${MINUS}0.2`, "bill delta −0.2 one decimal");
assert(formatKwh(1) === "1", "1 kWh int");

// v1.71 named export asserts. Namespace import so a missing export fails by name.
// magneto-api app/bill_check.py:33 @ 4c8303bc
assertNew(B.ROUTE_TOLERANCE_KWH === 2, "ROUTE_TOLERANCE_KWH");
assertNew(B.BILLS_INVALID_ERROR === "bills invalid (FastAPI 503)", "BILLS_INVALID_ERROR");
assertNew(
  B.BILLS_INVALID_HINT ===
    "bills.json must be {\"bills\":[\u2026]}, UTF-8 without BOM, at most 256 KiB, a readable file",
  "BILLS_INVALID_HINT",
);
assertNew(
  got(B.verdictText, "within tolerance") === "within tolerance (route \u00b12 kWh)",
  "verdictText within tolerance",
);
assertNew(got(B.verdictText, "check") === "check (route \u00b12 kWh)", "verdictText check");
assertNew(got(B.verdictText, "other") === "other", "verdictText other");
assertNew(
  got(B.routeEurLine, 1, 2) === "route est. ours \u20ac1.00 \u00b7 billed \u20ac2.00",
  "routeEurLine both",
);
assertNew(
  got(B.routeEurLine, null, 2) === "route est. billed \u20ac2.00",
  "routeEurLine billed only",
);
assertNew(
  got(B.routeDeltaEurLine, 0.49) === `route est. \u0394 +\u20ac0.49 (ours ${MINUS} billed)`,
  "routeDeltaEurLine",
);
assertNew(
  got(B.routeFooter, { energy_eur_per_kwh: 1.25, power_eur_per_day: 2.5 }) ===
    "route estimate at 1.25 \u20ac/kWh \u00b7 2.5 \u20ac/day (not the v1.70 bill pack)",
  "routeFooter",
);
assertNew(got(B.shownCountLine, 5) === "showing 3 of 5 bills (newest first)", "shownCountLine 5");
assertNew(got(B.shownCountLine, 4) === "showing 3 of 4 bills (newest first)", "shownCountLine 4");
assertNew(got(B.shownCountLine, 3) === null, "shownCountLine 3");
assertNew(got(B.shownCountLine, 0) === null, "shownCountLine 0");
assertNew(
  B.BILLS_INVALID_ERROR === "bills invalid (FastAPI 503)" &&
    got(B.billCheck503Error, { detail: "bills invalid" }) === B.BILLS_INVALID_ERROR,
  "billCheck503Error bills invalid",
);
assertNew(
  got(B.billCheck503Error, { detail: "no bills yet" }) === "no bills yet (FastAPI 503)",
  "billCheck503Error no bills yet",
);
assertNew(
  got(B.billCheck503Error, null) === "bill-check unavailable (HTTP 503)",
  "billCheck503Error null",
);
assertNew(
  got(B.billCheck503Error, { detail: "Service Unavailable" }) === "bill-check unavailable (HTTP 503)",
  "billCheck503Error other detail",
);
assertNew(
  got(B.dueLine, 77.55, 11.93) === "due \u20ac77.55 \u00b7 route est. other \u20ac11.93",
  "dueLine with other",
);
assertNew(got(B.dueLine, 77.55, null) === "due \u20ac77.55", "dueLine null other");
assertNew(
  cardSrc.includes("routeEurLine(") &&
    cardSrc.includes("routeDeltaEurLine(") &&
    cardSrc.includes("routeFooter(") &&
    cardSrc.includes("dueLine(") &&
    cardSrc.includes("verdictText(") &&
    cardSrc.includes("shownCountLine("),
  "card calls route helpers",
);
assertNew(
  cardSrc.includes("toneForVerdict(verdict)") &&
    !cardSrc.includes("toneForVerdict(verdictText") &&
    cardSrc.includes("verdictText(verdict)"),
  "card toneForVerdict raw verdict",
);
assertNew(
  cardSrc.includes("result.error === BILLS_INVALID_ERROR") && cardSrc.includes("{BILLS_INVALID_HINT}"),
  "card bills invalid hint",
);
assertNew(
  cardSrc.includes("shownCountLine(result.bills.length)") && !cardSrc.includes("showing 3 of"),
  "card count line",
);
const magSrc = fs.readFileSync(path.join(root, "lib/magneto.ts"), "utf8");
const fnStart = magSrc.indexOf("export async function fetchMystiqueBillCheck");
const fnEnd = magSrc.indexOf("export async function fetchMystiqueEnergyCost");
const billFn = fnStart >= 0 && fnEnd > fnStart ? magSrc.slice(fnStart, fnEnd) : "";
assertNew(
  fnStart >= 0 && billFn.includes("billCheck503Error(await res.json().catch(() => null))"),
  "fetchMystiqueBillCheck billCheck503Error",
);
assertNew(
  fnStart >= 0 && !billFn.includes("(FastAPI 503)"),
  "fetchMystiqueBillCheck no copied 503 string",
);
assertNew(
  /from\s+["']\.\/errtext\.mjs["']/.test(billSrc) && !/HTTP \$\{/.test(billSrc),
  "billcard errtext import",
);

// title after display asserts
assert(pageSrc.includes('title: "Magneto — v0.19.0"'), "page title v1.71");
assert(!pageSrc.includes('title: "Magneto — v0.79"'), "no v0.79 title");
assert(!pageSrc.includes('title: "Magneto — v0.76"'), "no v0.76 title");
if (newFails.length) process.exit(1);

console.log(`check-billcard: ok (${n} asserts)`);


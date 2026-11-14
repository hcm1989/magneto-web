#!/usr/bin/env node
/**
 * CI (v1.55): Mystique energy-cost card. Paper §7.1, tests T1–T6.
 * Each test loads what it needs with its own dynamic import inside its own try/catch and prints
 * "T<n> PASS" or "T<n> FAIL <reason>"; exit 1 if any test failed. No deps, no network.
 * Expected on main 52828935: T1–T6 FAIL. Expected on the v1.55 head: T1–T6 PASS.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const lib = (p) => pathToFileURL(path.join(root, "lib", p)).href;
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const J = (x) => JSON.stringify(x);
const fixture = (name) => {
  const p = path.join(root, "scripts", "fixtures", "energy-cost-bodies", name + ".json");
  if (!fs.existsSync(p)) throw new Error(`fixture ${name} missing`);
  return JSON.parse(fs.readFileSync(p, "utf8"));
};

const UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";
const TOKEN_UNSET = "MAGNETO_API_TOKEN is not set";
const DOT = " \u00b7 ";
// = desk:src/errtext.js RAW_RE, plus the bare web raw shapes (v1.54 check-friendly-errors.mjs)
const RAW_RE = /error sending request|error decoding|expected value|reqwest|serde|https?:\/\/| fetch failed:| JSON:| connect timeout$/i;
const WEB_RAW_RE = /fetch failed|Failed to fetch|Unexpected token|is not valid JSON/;
const raw = (s) => typeof s !== "string" || RAW_RE.test(s) || WEB_RAW_RE.test(s);

const named = (name, msg = "x") => { const e = new Error(msg); e.name = name; return e; };
const timeoutErr = () => (typeof DOMException === "function" ? new DOMException("The operation was aborted due to timeout", "TimeoutError") : named("TimeoutError"));
const netErr = () => new TypeError("fetch failed");
const jsonErr = () => new SyntaxError("Unexpected token '<', \"<html>not \"... is not valid JSON");
const tokenErr = () => new Error(TOKEN_UNSET);

/** One rendering of the happy days=7 fixture. Euro totals use formatEur; kWh and unit prices do not.
 * Numbers are build_cost@40be7be2 (2 dp per row, summed). */
const EXPECT_7 = "0.1638 €/kWh" + DOT + "0.2833 €/day\n56.725 kWh" + DOT + "energy €9.28" + DOT + "power €1.98" + DOT + "total €11.26";
const EXPECT_31 = "0.1638 €/kWh" + DOT + "0.2833 €/day\n250.825 kWh" + DOT + "energy €41.10" + DOT + "power €8.78" + DOT + "total €49.88";

async function test(id, body) {
  try {
    await body();
    console.log(`${id} PASS`);
    return true;
  } catch (e) {
    const why = e && e.code === "ERR_MODULE_NOT_FOUND" ? "module not found" : (e && e.message) || String(e);
    console.log(`${id} FAIL ${why}`);
    return false;
  }
}
const want = (got, exp, what) => { if (got !== exp) throw new Error(`${what}: got ${J(got)} want ${J(exp)}`); };
const ok = (c, what) => { if (!c) throw new Error(what); };
const notRaw = (s, what) => { if (raw(s)) throw new Error(`${what}: raw text ${J(s)}`); };

const results = [];

// T1 — catchEnergyCost, relays order. RAW_RE never matches an output.
results.push(await test("T1", async () => {
  const E = await import(lib("energy-cost.mjs"));
  ok(typeof E.catchEnergyCost === "function", "catchEnergyCost missing");
  want(E.catchEnergyCost(timeoutErr(), false), E.E_TIMEOUT, "timeout");
  want(E.catchEnergyCost(timeoutErr(), true), E.E_TIMEOUT, "timeout wins over responded");
  want(E.catchEnergyCost(new TypeError("Cannot read properties of undefined"), true), E.E_BAD, "responded TypeError → bad payload");
  want(E.catchEnergyCost(jsonErr(), true), E.E_BAD, "responded SyntaxError → bad payload");
  want(E.catchEnergyCost(tokenErr(), true), E.E_BAD, "responded before TOKEN_UNSET");
  want(E.catchEnergyCost(tokenErr(), false), TOKEN_UNSET, "TOKEN_UNSET");
  want(E.catchEnergyCost(new Error(TOKEN_UNSET + " planted"), false), E.E_UNREACH, "TOKEN_UNSET is equality only");
  want(E.catchEnergyCost(netErr(), false), E.E_UNREACH, "unreachable");
  want(E.catchEnergyCost("x", false), E.E_UNREACH, "non-Error → unreachable");
  want(E.catchEnergyCost(jsonErr(), false), E.E_UNREACH, "SyntaxError without a response → unreachable");
  const planted = new Error("error sending request for url (http://192.0.2.1:8000/x): Bearer dummy-v155-not-a-token");
  for (const [e, r] of [[netErr(), false], [jsonErr(), true], [planted, false], [planted, true], [new Error("boom"), true], [{ message: "fetch failed" }, false], [null, false], [timeoutErr(), true]]) {
    const t = E.catchEnergyCost(e, r);
    notRaw(t, "catchEnergyCost output");
    ok(!/192\.0\.2\.1|Bearer|dummy-v155/.test(t), `catchEnergyCost leaked ${J(t)}`);
  }
}));

// T2 — one rendering of the happy fixtures. The string is exact: API precision for prices and kWh, formatEur for euros.
results.push(await test("T2", async () => {
  const E = await import(lib("energy-cost.mjs"));
  const B = await import(lib("billcard.mjs"));
  const happy7 = fixture("happy-7");
  const happy31 = fixture("happy-31");
  const view7 = E.normalizeEnergyCost(happy7);
  const view31 = E.normalizeEnergyCost(happy31);
  ok(view7.ok === true && view31.ok === true, "happy fixtures normalise");
  want(view7.daysRequested, happy7.days_requested, "days=7 days_requested");
  want(view31.daysRequested, happy31.days_requested, "days=31 days_requested");
  want(view7.daysRequested, 7, "happy-7 asks for 7");
  want(view31.daysRequested, 31, "happy-31 asks for 31");
  want(E.renderEnergyCost(view7), EXPECT_7, "days=7 rendered string");
  want(E.renderEnergyCost(view31), EXPECT_31, "days=31 rendered string");
  want(JSON.stringify(happy7.totals.kwh), "56.725", "fixture kWh is the unrounded 56.725");
  want(JSON.stringify(happy7.prices.energy_eur_per_kwh), "0.1638", "fixture energy price");
  want(JSON.stringify(happy7.prices.power_eur_per_day), "0.2833", "fixture power price");
  want(happy7.prices.source, "bill_check", "prices.source is bill_check");
  ok(EXPECT_7.startsWith("0.1638 €/kWh" + DOT + "0.2833 €/day\n" + JSON.stringify(happy7.totals.kwh) + " kWh" + DOT), "days=7 string is the fixture's own precision");
  ok(EXPECT_7.endsWith(`energy ${B.formatEur(happy7.totals.energy_eur)}${DOT}power ${B.formatEur(happy7.totals.power_eur)}${DOT}total ${B.formatEur(happy7.totals.total_eur)}`), "days=7 euros are formatEur of the API totals");
  ok(EXPECT_31.endsWith(`energy ${B.formatEur(happy31.totals.energy_eur)}${DOT}power ${B.formatEur(happy31.totals.power_eur)}${DOT}total ${B.formatEur(happy31.totals.total_eur)}`), "days=31 euros are formatEur of the API totals");
  want(E.lowerBoundNote(view7.days), null, "happy-7 has no lower-bound note");
  const src = read("lib/energy-cost.mjs") + read("app/energy-cost-card.tsx");
  ok(!/0\.1638|0\.2833/.test(src), "no tariff literal in the lib or the card");
  ok(!/\bkwh\s*\*|energy_eur_per_kwh\s*\*|power_eur_per_day\s*\*/.test(src), "no client-side price recompute");
}));

// T3 — M is wh == null, P is partial && wh != null. totals.days_partial is not P. total_eur still renders.
results.push(await test("T3", async () => {
  const E = await import(lib("energy-cost.mjs"));
  const B = await import(lib("billcard.mjs"));
  const mixed = fixture("mixed");
  const view = E.normalizeEnergyCost(mixed);
  ok(view.ok === true, "mixed fixture normalises");
  const note = E.lowerBoundNote(view.days);
  want(note, "lower bound" + DOT + "1 missing" + DOT + "1 partial", "M and P");
  ok(mixed.totals.days_partial === 2, "fixture days_partial counts the missing day too");
  ok(!String(note).includes("2 partial"), "P is not totals.days_partial");
  const rendered = E.renderEnergyCost(view);
  want(rendered, "0.1638 €/kWh" + DOT + "0.2833 €/day\n47.625 kWh" + DOT + "energy €7.79" + DOT + "power €1.98" + DOT + "total €9.77", "mixed totals still shown");
  ok(String(rendered).endsWith(`total ${B.formatEur(mixed.totals.total_eur)}`), "total_eur is the API value via formatEur");
  ok(String(rendered).includes("power €1.98"), "mixed power includes the missing day");
  const missingRendered = E.renderEnergyCost(E.normalizeEnergyCost(fixture("missing")));
  want(missingRendered, "0.1638 €/kWh" + DOT + "0.2833 €/day\n49.125 kWh" + DOT + "energy €8.04" + DOT + "power €1.98" + DOT + "total €10.02", "missing power is charged for every requested day");
  const missing = E.normalizeEnergyCost(fixture("missing"));
  const partial = E.normalizeEnergyCost(fixture("partial"));
  want(E.lowerBoundNote(missing.days), "lower bound" + DOT + "1 missing", "zero partial side omitted");
  want(E.lowerBoundNote(partial.days), "lower bound" + DOT + "1 partial", "zero missing side omitted");
  ok(fixture("missing").totals.days_partial === 1 && E.lowerBoundNote(missing.days).indexOf("partial") < 0, "missing-only does not print days_partial as P");
}));

// T4 — schema_version 2 → E_SCHEMA and no totals rendered. Incomplete schema-1 bodies are bad payload.
results.push(await test("T4", async () => {
  const E = await import(lib("energy-cost.mjs"));
  const body = fixture("happy-7");
  body.schema_version = 2;
  const view = E.normalizeEnergyCost(body);
  want(view.ok, false, "schema 2 is not ok");
  want(view.error, E.E_SCHEMA, "schema 2 error");
  ok(!("totals" in view), "schema 2 result has no totals");
  want(E.renderEnergyCost(view), null, "schema 2 renders no numbers");
  want(E.normalizeEnergyCost({ schema_version: 1, days_requested: 7, days: {} }).error, E.E_BAD, "non-array days");
  want(E.normalizeEnergyCost({ schema_version: 1, days_requested: 7, days: [] }).error, E.E_BAD, "missing totals");
}));

// T5 — HTTP map. 504 has no stale flag and stays red.
results.push(await test("T5", async () => {
  const E = await import(lib("energy-cost.mjs"));
  want(E.mapEnergyCostHttp(401).error, UNAUTH, "401");
  want(E.mapEnergyCostHttp(404).error, "energy cost unavailable (HTTP 404)", "404");
  want(E.mapEnergyCostHttp(500).error, "energy cost unavailable (HTTP 500)", "500");
  const s504 = E.mapEnergyCostHttp(504);
  want(s504.error, "energy cost unavailable (HTTP 504)", "504");
  ok(s504.stale !== true, "504 result has no stale: true");
  ok(!Object.prototype.hasOwnProperty.call(s504, "stale"), "504 result has no stale key");
  want(E.errorColor(s504.error), E.C_RED, "504 stays red");
  ok(E.errorColor(s504.error) !== "#f0d78c", "504 is not amber");
  want(E.mapEnergyCostHttp(503, "no energy_wh yet").error, "no energy_wh yet (FastAPI 503)", "503 energy_wh");
  want(E.mapEnergyCostHttp(503, "no energy days yet").error, "no energy days yet (FastAPI 503)", "503 energy days");
  want(E.mapEnergyCostHttp(503, "something else").error, "energy cost unavailable (HTTP 503)", "503 other detail");
  want(E.mapEnergyCostHttp(503).error, "energy cost unavailable (HTTP 503)", "503 without detail");
}));

// T6 — static scan. Title pins v1.55. No raw message, no HTML sink, no eurh import, no tariff literal.
results.push(await test("T6", async () => {
  const page = read("app/page.tsx");
  ok(page.includes('title: "Magneto — v0.17.0"') && /<h1[\s\S]*?Magneto — v0\.17\.0/.test(page) && page.includes("web v0.17.0)"), "title still not v1.55");
  ok(JSON.parse(read("package.json") || "{}").version === "0.17.0", "package version stays 0.12.0");
  const files = ["lib/magneto.ts", "lib/energy-cost.mjs", "app/energy-cost-card.tsx", "app/api/energy-cost/route.ts"];
  for (const f of files) {
    const s = read(f);
    ok(s.length > 0, `${f} missing`);
    ok(!/return e\.message/.test(s), `${f} has return e.message`);
    ok(!/innerHTML|dangerouslySetInnerHTML/.test(s), `${f} has an HTML sink`);
    ok(!/0\.1638|0\.2833/.test(s), `${f} has a tariff literal`);
  }
  for (const f of ["lib/energy-cost.mjs", "app/energy-cost-card.tsx", "app/api/energy-cost/route.ts"]) {
    const s = read(f);
    ok(!/from\s+["'][^"']*eurh\.mjs["']/.test(s), `${f} imports eurh`);
    ok(!/\beurh\b/.test(s), `${f} mentions eurh`);
  }
  const mag = read("lib/magneto.ts");
  const iFn = mag.indexOf("export async function fetchMystiqueEnergyCost");
  const jFn = mag.indexOf("\nexport ", iFn + 10);
  const fn = iFn < 0 ? "" : mag.slice(iFn, jFn < 0 ? mag.length : jFn);
  ok(fn.length > 0, "fetchMystiqueEnergyCost missing");
  ok(!/\beurh\b|0\.1638|0\.2833|\bstale\b/.test(fn), "energy-cost fetch recomputes, imports eurh, or sets stale");
  ok(fn.includes("catchEnergyCost") && fn.includes("mapEnergyCostHttp"), "fetch uses catchEnergyCost and mapEnergyCostHttp");
  ok(fn.includes("/telemetry/mystique/energy/cost?days=7") && fn.includes("/telemetry/mystique/energy/cost?days=31"), "fetch paths");
  const route = read("app/api/energy-cost/route.ts");
  ok(route.includes("parseDaysParam"), "route reuses parseDaysParam");
  ok(route.includes('getAll("days")'), "route rejects a repeated days param");
  ok(route.includes('error: "energy cost unavailable"') && route.includes("status: 400"), "400 body");
  ok(/Cache-Control["']?\s*:\s*["']no-store["']/.test(route) || route.includes('"Cache-Control": "no-store"') || route.includes("no-store"), "Cache-Control no-store");
  const card = read("app/energy-cost-card.tsx");
  ok(card.includes("renderEnergyCost"), "card renders the tested string");
  ok(card.includes("ENERGY_COST_POLL_MS") && card.includes("magneto.web.energyCostDays") === false, "card uses the lib poll");
  ok(!/<table\b/.test(card), "no per-day table");
  const E = await import(lib("energy-cost.mjs"));
  want(E.ENERGY_COST_POLL_MS, 300000, "poll is 300 s");
  want(E.ENERGY_COST_DAYS_KEY, "magneto.web.energyCostDays", "storage key");
  ok(E.CAPTION_7.includes("incl. today so far") && E.CAPTION_31.includes("incl. today so far"), "captions include today");
  ok(E.CAPTION_7.includes("7 days") && E.CAPTION_31.includes("30 days + today"), "range labels");
  const iStrip = page.indexOf("<EnergyDaysStrip");
  const iCost = page.indexOf("<EnergyCostCard");
  const iBill = page.indexOf("<BillCheckCard");
  ok(iStrip > 0 && iCost > iStrip && iBill > iCost, "card is after EnergyDaysStrip and before BillCheckCard");
  ok(!/from\s+["']@\/lib\/eurh\.mjs["']/.test(fn), "fetch function does not import eurh");
}));

const failed = results.filter((r) => !r).length;
console.log(`check-energy-cost: ${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);

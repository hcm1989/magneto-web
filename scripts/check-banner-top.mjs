#!/usr/bin/env node
/**
 * CI: v0.88 offline banner on top — one line between the fault ticker and #cockpit-cards
 * (outside every device group), no auto-open, no card-level silent opt-out, always-mounted
 * polite live region that takes ZERO space when empty (Benje), v0.87 logic unchanged.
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

// --- Placement (source order of the real page.tsx JSX) ---
const page = read("app/page.tsx");
const jsx = page.slice(page.indexOf("return (\n    <main"));
const iBanner = jsx.indexOf("<OfflineBanner");
const iTicker = jsx.indexOf("<FaultTicker");
const iCards = jsx.indexOf('id="cockpit-cards"');
const iGroup = jsx.indexOf("<MgGroup");
assert((jsx.match(/<OfflineBanner\b/g) || []).length === 1, "exactly one <OfflineBanner />");
assert(iBanner > iTicker && iTicker > 0, "banner after the fault ticker");
assert(iBanner >= 0 && iBanner < iCards, "banner before #cockpit-cards (outside the dim + silent filters)");
assert(iBanner < iGroup, "banner outside every device group");
assert(/<EnergyDaysStrip\s*\/>\s*<IngestHealthLine\s*\/>/.test(page), "old in-card spot removed: ingest line alone");
assert(/Magneto — v0\.22\.0/.test(page) && page.includes("web v0.22.0"), "title v1.55");

// --- Silent / dim: no rule targets the banner; filters stay scoped to .mission / #cockpit-cards ---
const css = (page.match(/const GRID_CSS = \[[\s\S]*?\];/) || [""])[0];
assert(!css.includes("data-offline-banner") && !css.includes(":has("), "no card-level silent opt-out / :has rule");
const filterRules = css.split("\n").filter((l) => /filter:\s*saturate|opacity:\s*0\.45/.test(l));
assert(filterRules.length >= 3 && filterRules.every((l) => /\.mission|#cockpit-cards/.test(l)), "silent/dim rules only hit .mission / #cockpit-cards");

// --- No auto-open ---
const banner = read("app/offline-banner.tsx");
assert(!/pinGroup|magneto-pin-group|dispatchEvent|\.open\s*=/.test(banner) && !read("app/strip-nav.tsx").includes("pinGroupOpen"), "no auto-open of a group");
assert(!/return null/.test(banner), "component never unmounts the live region (no `return null`)");
assert(/<p \{\.\.\.props\}>/.test(banner) && banner.includes("bannerHostProps(line)"), "component spreads bannerHostProps(line)");
assert(!/onClick|role=\{?["']button|tabIndex/.test(banner), "display only: not clickable / focusable");

// --- Live region + zero space (real lib/offline.mjs) ---
const modPath = path.join(root, "lib/offline.mjs");
const M = fs.existsSync(modPath) ? await import(pathToFileURL(modPath).href) : {};
assert(typeof M.bannerHostProps === "function", "lib/offline.mjs exports bannerHostProps");
if (typeof M.bannerHostProps === "function") {
  const empty = M.bannerHostProps(null);
  const emptyOnline = M.bannerHostProps({ visible: false, tokens: [], text: "" });
  for (const [label, p] of [["null", empty], ["online", emptyOnline]]) {
    assert(p.role === "status" && p["aria-live"] === "polite" && p["aria-atomic"] === "true", `${label}: role=status aria-live=polite aria-atomic`);
    assert(p["data-offline-banner"] === "1" && p["data-empty"] === "1", `${label}: marker + data-empty`);
    const st = p.style || {};
    assert(st.height === 0 && st.margin === 0 && st.padding === 0, `${label}: ZERO space (height/margin/padding 0)`);
    assert(st.overflow === "hidden" && (st.border === 0 || st.border === undefined), `${label}: nothing can leak out`);
  }
  const shown = M.bannerHostProps({ visible: true, tokens: [], text: "x" });
  assert(shown.role === "status" && shown["aria-live"] === "polite", "visible: same live region");
  assert(shown["data-empty"] === undefined && shown.style.height === undefined && shown.style.margin !== 0, "visible: takes its line");
  assert(Object.keys(empty).join() === Object.keys(shown).join(), "same attribute keys mounted/empty (stable node)");

  // v0.87 logic unchanged (regression guard)
  const ages = (m, dht = 5) => ({ power_w: m, voltage_v: m, current_a: m, frequency_hz: m, energy_wh: m, dht });
  const ok = (live, st = "online") => ({ ok: true, live_age_s: live, sabretooth_status: st });
  const run = (inputs, s = M.createOfflineState()) => inputs.reduce((a, i) => M.stepOffline(a, i), s);
  const up = run([ok(ages(120)), ok(ages(240))]);
  assert(M.buildOfflineLine(up).text === "Mystique offline 4 min", "v0.87: raise at 120 s ×2");
  assert(run([ok(ages(90))], up).mystique.offline && !run([ok(ages(59))], up).mystique.offline, "v0.87: 60/120 hysteresis");
  assert(M.mystiqueAge({ power_w: 900, voltage_v: 3 }) === 3, "v0.87: freshest Mystique leaf");
  const s503 = run([ok(ages(5, 200), null), ok(ages(5, 230), null)]);
  assert(s503.sabretooth.offline && !run([ok(ages(5, 10), null)], s503).sabretooth.offline, "v0.87.1: st-null clear fix");
  assert(M.OFFLINE_POLL_MS === 30_000, "v0.87: 30 s poll");
}

const pkg = JSON.parse(read("package.json") || "{}");
assert(pkg.version === "0.22.0", "package stays 0.12.0");
assert(read(".github/workflows/ci.yml").includes("node scripts/check-banner-top.mjs"), "CI runs check-banner-top");

if (fails.length) {
  console.error(`check-banner-top: ${fails.length} of ${n} asserts FAILED`);
  process.exit(1);
}
console.log(`OK check-banner-top.mjs (${n} asserts)`);

#!/usr/bin/env node
/** CI: v0.83 ingest health line — wiring guards (fail-on-main) + formatter behaviour. */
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

const page = fs.readFileSync(path.join(root, "app/page.tsx"), "utf8");
assert(page.includes("IngestHealthLine"), "page mounts IngestHealthLine");
assert(
  /EnergyHoursStrip[\s\S]*?<IngestHealthLine\s*\/>/.test(page),
  "ingest line under EnergyHoursStrip",
);
assert(/Magneto — v0\.83/.test(page), "title v0.83");
assert(!/Magneto — v0\.81/.test(page), "no leftover v0.81 title");

const magneto = fs.readFileSync(path.join(root, "lib/magneto.ts"), "utf8");
assert(magneto.includes("/telemetry/mystique/ingest"), "magneto.ts hits /ingest");
assert(magneto.includes("fetchMystiqueIngest"), "fetchMystiqueIngest export");
assert(magneto.includes('error: "health unavailable"'), "401 → health unavailable");

const ar = fs.readFileSync(path.join(root, "app/auto-refresh.tsx"), "utf8");
assert(ar.includes("magneto-refresh"), "auto-refresh dispatches magneto-refresh");

const linePath = path.join(root, "app/ingest-health-line.tsx");
assert(fs.existsSync(linePath), "ingest-health-line.tsx present");
const line = fs.readFileSync(linePath, "utf8");
assert(line.includes('data-ingest-health="1"'), "data-ingest-health marker");
assert(line.includes("magneto-refresh"), "line listens for Refresh");
assert(line.includes("INGEST_POLL_MS"), "30s poll constant");
assert(line.includes("/api/ingest"), "fetches /api/ingest");

const route = path.join(root, "app/api/ingest/route.ts");
assert(fs.existsSync(route), "api/ingest route present");

const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
assert(pkg.version === "0.12.0", "package stays 0.12.0");

const ingestPath = path.join(root, "lib/ingest.mjs");
assert(fs.existsSync(ingestPath), "lib/ingest.mjs present");

const {
  buildIngestLine,
  formatLiveAge,
  formatUptime,
  LIVE_STALE_S,
  UNAVAILABLE,
} = await import(pathToFileURL(ingestPath).href);

assert(LIVE_STALE_S === 30, "stale threshold 30s");

const fresh = formatLiveAge(3);
assert(fresh.text === "live 3 s" && !fresh.amber, "fresh live 3 s");
const stale = formatLiveAge(45);
assert(stale.text === "live 45 s" && stale.amber, "stale live 45 s amber");
const unknown = formatLiveAge(null);
assert(unknown.text === "live —" && !unknown.amber, "null → live —");

assert(formatUptime(90).text === "up 1 m", "uptime <1h minutes");
assert(formatUptime(2 * 86400 + 4 * 3600).text === "up 2 d 4 h", "uptime days+hours");

const body = {
  uptime_s: 2 * 86400 + 4 * 3600,
  nonfinite_rejects: { power_w: 0, energy_wh: 0, dht_temperature_c: 0 },
  coarse_hold: { messages: 5, episodes: 1, last_t: 1 },
  rebaseline: { count: 0, last: null },
  live_age_s: { energy_wh: 3 },
};
const model = buildIngestLine(body);
assert(model.ok, "model ok");
assert(
  model.plain === "live 3 s · rejects 0 · holds 1 · rebases 0 · up 2 d 4 h",
  `plain got ${model.plain}`,
);

const hi = buildIngestLine({
  ...body,
  live_age_s: { energy_wh: 45 },
  nonfinite_rejects: { power_w: 2 },
  coarse_hold: { episodes: 2 },
  rebaseline: { count: 1 },
});
assert(hi.ok && hi.tokens[0].amber, "live amber");
assert(hi.tokens[1].amber && hi.tokens[1].text === "rejects 2", "rejects amber");
assert(hi.tokens[2].amber, "holds amber");
assert(hi.tokens[3].amber, "rebases amber");

const bad = buildIngestLine(null, { unavailable: true });
assert(!bad.ok && bad.plain === UNAVAILABLE, "unavailable text");
assert(UNAVAILABLE === "health unavailable", "exact unavailable string");

console.log(`ok ${n} checks`);

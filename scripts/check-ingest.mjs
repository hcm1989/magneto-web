#!/usr/bin/env node
/** CI: v0.83 ingest health — wiring + formatter + 30s poll + apply-gate. */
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
assert(/Magneto — v0\.15\.0/.test(page), "title v1.55");

const magneto = fs.readFileSync(path.join(root, "lib/magneto.ts"), "utf8");
assert(magneto.includes("/telemetry/mystique/ingest"), "magneto.ts hits /ingest");
assert(magneto.includes("fetchMystiqueIngest"), "fetchMystiqueIngest export");

const ar = fs.readFileSync(path.join(root, "app/auto-refresh.tsx"), "utf8");
assert(!ar.includes("magneto-refresh"), "auto-refresh must NOT dispatch magneto-refresh");

const line = fs.readFileSync(path.join(root, "app/ingest-health-line.tsx"), "utf8");
assert(line.includes('data-ingest-health="1"'), "data-ingest-health marker");
assert(!line.includes("magneto-refresh"), "line must NOT listen for magneto-refresh");
assert(line.includes("createIngestPoller"), "uses createIngestPoller");
assert(line.includes("createApplyGate"), "uses createApplyGate");
assert(line.includes("INGEST_POLL_MS"), "30s poll constant");
// Parent wrap must not set opacity (amber would be dimmed by inheritance)
{
  const m = line.match(/const wrap:[\s\S]*?=\s*\{([\s\S]*?)\n\};/);
  assert(m && !/opacity/.test(m[1]), "wrap has no opacity");
}
assert(line.includes("amberTok"), "amberTok style");

assert(fs.existsSync(path.join(root, "app/api/ingest/route.ts")), "api/ingest route");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
assert(pkg.version === "0.15.0", "package stays 0.12.0");

const nextEnv = fs.readFileSync(path.join(root, "next-env.d.ts"), "utf8");
assert(
  !nextEnv.includes("./.next/types/routes.d.ts"),
  "next-env.d.ts must not include build rewrite routes.d.ts",
);

const {
  buildIngestLine,
  formatLiveAge,
  formatUptime,
  LIVE_STALE_S,
  UNAVAILABLE,
  UPTIME_CAP_DAYS,
  createApplyGate,
  createIngestPoller,
  INGEST_POLL_MS,
} = await import(pathToFileURL(path.join(root, "lib/ingest.mjs")).href);

assert(LIVE_STALE_S === 30, "stale threshold 30s");
assert(INGEST_POLL_MS === 30_000, "poll 30s");
assert(UPTIME_CAP_DAYS === 9999, "uptime cap days");

const fresh = formatLiveAge(3);
assert(fresh.text === "live 3 s" && !fresh.amber, "fresh live 3 s");
const floor = formatLiveAge(30.4);
assert(floor.text === "live 30 s" && !floor.amber, "30.4 → live 30 s no amber");
const exactly = formatLiveAge(30);
assert(exactly.text === "live 30 s" && !exactly.amber, "30 → no amber");
const stale = formatLiveAge(45);
assert(stale.text === "live 45 s" && stale.amber, "stale live 45 s amber");
const unknown = formatLiveAge(null);
assert(unknown.text === "live —" && !unknown.amber, "null → live —");

assert(formatUptime(90).text === "up 1 m", "uptime <1h minutes");
assert(formatUptime(2 * 86400 + 4 * 3600).text === "up 2 d 4 h", "uptime days+hours");
const absurd = formatUptime((UPTIME_CAP_DAYS + 1) * 86400);
assert(absurd.text === "up —", "uptime above 9999 d → up —");

const model = buildIngestLine({
  uptime_s: 2 * 86400 + 4 * 3600,
  nonfinite_rejects: { power_w: 0 },
  coarse_hold: { messages: 5, episodes: 1 },
  rebaseline: { count: 0 },
  live_age_s: { energy_wh: 3 },
});
assert(model.ok, "model ok");
assert(
  model.plain === "live 3 s · rejects 0 · holds 1 · rebases 0 · up 2 d 4 h",
  `plain got ${model.plain}`,
);

const bad = buildIngestLine(null, { unavailable: true });
assert(!bad.ok && bad.plain === UNAVAILABLE, "unavailable text");

// Apply gate: stale in-flight ignored
const gate = createApplyGate();
const id1 = gate.start();
const id2 = gate.start();
assert(!gate.isCurrent(id1), "older fetch not current");
assert(gate.isCurrent(id2), "newer fetch current");

// Fake timers: fetches at 0 / 30 / 60 only (not every 12 s)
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
    intervalMs: INGEST_POLL_MS,
    isHidden: () => false,
    setTimeoutFn,
    clearTimeoutFn,
  });
  await poller.start();
  assert(hits.length === 1 && hits[0] === 0, "fetch at t=0");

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
  assert(hits.length === 1, "no fetch at 12 s");
  await advance(18_000); // → 30 s
  assert(hits.length === 2 && hits[1] === 30_000, "fetch at 30 s");
  await advance(30_000); // → 60 s
  assert(hits.length === 3 && hits[2] === 60_000, "fetch at 60 s");
  // ensure not 12s cadence: between 30 and 60 only one hit
  await advance(12_000); // → 72
  assert(hits.length === 3, "still no extra fetch at 72 s");
  poller.stop();
}

console.log(`ok ${n} checks`);

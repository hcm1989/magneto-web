#!/usr/bin/env node
/**
 * v1.62 fake magneto-api for GET /telemetry/mystique/power/stats.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v162-not-a-token`
 * (anything else, or mode 401, → 401). Never logs headers: one line per request
 * with the mode and the path.
 * Mode from env FAKE_MODE: ok | restored-live | restored-notlive | single | down | 503 | 401 | 422 | schema2 | bad | extreme
 */
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v162-not-a-token";
export const MODES = ["ok", "restored-live", "restored-notlive", "single", "down", "503", "401", "422", "schema2", "bad", "extreme"];
/** magneto-api@4933506f app/power_stats.py:23 */
export const TOPIC = "qe/asteroid-m/mystique/power_w";
/** magneto-api@4933506f app/power_stats.py:24 */
export const SOURCE = "magneto-api receive of power_w (live and restored)";
const PATHNAME = "/telemetry/mystique/power/stats";

export function powerStatsBody(mode, windowS = 3600) {
  const asOfT = 1762603200;
  const base = {
    schema_version: 1,
    source: SOURCE,
    topic: TOPIC,
    as_of: "2026-11-08T12:00:00+00:00",
    as_of_t: asOfT,
    window_s: windowS,
    samples: 4,
    coverage: { first_t: 1762600000, last_t: 1762603100, span_s: 3100, largest_gap_s: 40.5 },
    w: { min: 100.1, min_t: 1762600100, max: 2400.4, max_t: 1762602000, mean: 800.2, median: 750.5, p95: 2200 },
    last: { w: 500.5, t: 1762603100, age_s: 100, live: true },
    api_mqtt: { link: "up", down_for_s: null },
    persistence: { ring_persist_capable: true, restored_samples_included: true },
  };
  if (mode === "restored-live") {
    base.last.live = true;
    base.persistence.restored_samples_included = true;
    return base;
  }
  if (mode === "restored-notlive") {
    base.last.live = false;
    base.persistence.restored_samples_included = true;
    return base;
  }
  if (mode === "single") {
    base.samples = 1;
    base.coverage = { first_t: 1762603100, last_t: 1762603100, span_s: 0, largest_gap_s: null };
    base.w = { min: 500.5, min_t: 1762603100, max: 500.5, max_t: 1762603100, mean: 500.5, median: 500.5, p95: 500.5 };
    base.last = { w: 500.5, t: 1762603100, age_s: 100, live: true };
    return base;
  }
  if (mode === "down") {
    base.api_mqtt = { link: "down", down_for_s: 12.5 };
    base.last.live = false;
    return base;
  }
  if (mode === "schema2") {
    return {
      schema_version: 2,
      source: SOURCE,
      window_s: windowS,
      samples: 9,
      w: { min: 1, max: 424242.5, mean: 424242.5, median: 3, p95: 4 },
      coverage: { first_t: 1, last_t: 2, span_s: 1, largest_gap_s: 1 },
    };
  }
  if (mode === "extreme") {
    base.samples = 3;
    base.coverage.largest_gap_s = 1;
    base.w = {
      min: -1e308,
      min_t: 1762600100,
      max: 1e308,
      max_t: 1762602000,
      mean: 0,
      median: 0,
      p95: 0,
    };
    base.last.w = 0;
    return base;
  }
  return base;
}

function windowOf(reqUrl) {
  try {
    const raw = new URL(reqUrl, "http://127.0.0.1").searchParams.get("window_s");
    if (raw == null) return 3600;
    if (!/^[0-9]+$/.test(raw)) return null;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 60 || n > 3600) return null;
    return n;
  } catch {
    return null;
  }
}

function send(res, status, text) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(text);
}

export function createFake(mode) {
  if (HOST !== "127.0.0.1") throw new Error("fake host must be loopback");
  if (!MODES.includes(mode)) {
    const err = new Error("unknown FAKE_MODE");
    err.code = "BAD_MODE";
    throw err;
  }
  let current = mode;
  const server = http.createServer((req, res) => {
    const requestMode = current;
    const raw = req.url || "/";
    const p = raw.split("?")[0];
    console.log(`mode=${requestMode} ${req.method} ${p}`);
    if (req.method !== "GET" || p !== PATHNAME) return send(res, 404, '{"detail":"Not Found"}');
    if (req.headers.authorization !== "Bearer " + DUMMY || requestMode === "401") return send(res, 401, '{"detail":"unauthorized"}');
    if (requestMode === "422") return send(res, 422, '{"detail":"window_s out of range"}');
    if (requestMode === "503") return send(res, 503, '{"detail":"no power_w history yet"}');
    if (requestMode === "bad") return send(res, 200, '{"schema_version":1,"samples":"nope"}');
    const windowS = windowOf(raw);
    if (windowS == null) return send(res, 422, '{"detail":"window_s out of range"}');
    const name = requestMode === "schema2" ? "schema2" : requestMode;
    return send(res, 200, JSON.stringify(powerStatsBody(name, windowS)));
  });
  server.setMode = (next) => {
    if (!MODES.includes(next)) {
      const err = new Error("unknown FAKE_MODE");
      err.code = "BAD_MODE";
      throw err;
    }
    current = next;
  };
  return server;
}

export function listenFake(mode, port = PORT) {
  const server = createFake(mode);
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, HOST, () => {
      const addr = server.address();
      if (!addr || typeof addr === "string" || addr.address !== HOST) {
        server.close();
        reject(new Error("fake did not bind 127.0.0.1"));
        return;
      }
      resolve(server);
    });
  });
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (invoked) {
  const mode = process.env.FAKE_MODE || "ok";
  if (!MODES.includes(mode)) {
    console.log(`fake-magneto-api-v162: unknown FAKE_MODE (use one of: ${MODES.join(", ")})`);
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log(`fake-magneto-api-v162: mode=${mode} on http://${HOST}:${PORT} (dummy token only)`);
  }).catch((e) => {
    console.log(`fake-magneto-api-v162: ${e && e.message ? e.message : "listen failed"}`);
    process.exit(1);
  });
}

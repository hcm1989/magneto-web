#!/usr/bin/env node
/**
 * v1.129 fake magneto-api for GET /telemetry/mystique/energy/hours/cost.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v1129-not-a-token`
 * (anything else, or mode 401, is a 401). Never logs headers: one line per request with
 * the mode, the method and the path. Query strings are echoed in the log line only.
 * Mode from env FAKE_MODE (default ok). An unknown mode exits 2.
 * Bodies are the verbatim TestClient output of magneto-api 233ea6bf. Not in CI.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v1129-not-a-token";
export const MODES = [
  "ok", "dst", "zero", "nulls", "rounding", "yesterday",
  "401", "403", "404", "500", "502", "503", "503hours", "504",
  "badjson", "badshape", "schema2", "slow",
];
const PATHNAME = "/telemetry/mystique/energy/hours/cost";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = path.join(root, "scripts/fixtures/hours-cost-bodies");
const BODIES = {
  401: '{"detail":"Missing or invalid Authorization header"}',
  403: '{"detail":"Forbidden"}',
  404: '{"detail":"Not Found"}',
  500: '{"detail":"MAGNETO_API_TOKEN is not configured"}',
  502: "Bad Gateway",
};

function readFix(name) {
  return fs.readFileSync(path.join(FIX, name + ".json"));
}

export function bodyFor(mode) {
  if (mode === "ok" || mode === "slow" || mode === "yesterday") return readFix("yesterday_and_today_priced");
  if (mode === "dst") return readFix("dst_fall_back_25h_yesterday");
  if (mode === "zero") return readFix("measured_zero_hour_priced_zero");
  if (mode === "nulls") return readFix("past_empty_partial_null_totals");
  if (mode === "rounding") return readFix("row_sum_differs_from_day_price");
  if (mode === "badshape") {
    const b = JSON.parse(readFix("yesterday_and_today_priced").toString("utf8"));
    delete b.prices;
    return Buffer.from(JSON.stringify(b));
  }
  if (mode === "schema2") {
    const b = JSON.parse(readFix("yesterday_and_today_priced").toString("utf8"));
    b.schema_version = 2;
    return Buffer.from(JSON.stringify(b));
  }
  return null;
}

function send(res, status, body, extra) {
  res.writeHead(status, { "Content-Type": "application/json", ...(extra || {}) });
  res.end(body);
}

function refuse(host) {
  if (host !== "127.0.0.1") {
    const err = new Error("fake host must be loopback");
    err.code = "BAD_HOST";
    throw err;
  }
}

export function createFake(mode) {
  refuse(HOST);
  if (!MODES.includes(mode)) {
    const err = new Error("unknown FAKE_MODE");
    err.code = "BAD_MODE";
    throw err;
  }
  let current = mode;
  let hits = 0;
  const server = http.createServer((req, res) => {
    req.on("error", () => {});
    res.on("error", () => {});
    hits += 1;
    const requestMode = current;
    const raw = req.url || "/";
    const at = raw.indexOf("?");
    const p = at < 0 ? raw : raw.slice(0, at);
    const q = at < 0 ? "" : raw.slice(at + 1);
    console.log("mode=" + requestMode + " " + req.method + " " + p + (q ? "?" + q : ""));
    if (req.method !== "GET" || p !== PATHNAME || requestMode === "404") return send(res, 404, BODIES[404]);
    if (req.headers.authorization !== "Bearer " + DUMMY || requestMode === "401") {
      return send(res, 401, BODIES[401], { "WWW-Authenticate": "Bearer" });
    }
    if (requestMode === "403") return send(res, 403, BODIES[403]);
    if (requestMode === "500") return send(res, 500, BODIES[500]);
    if (requestMode === "502") return send(res, 502, BODIES[502]);
    if (requestMode === "503") return send(res, 503, readFix("cold_start_503"));
    if (requestMode === "503hours") return send(res, 503, readFix("no_energy_hours_503"));
    if (requestMode === "504") return send(res, 504, readFix("stale_retained_504"));
    if (requestMode === "badjson") return send(res, 200, "{");
    const json = bodyFor(requestMode);
    if (!json) return send(res, 404, BODIES[404]);
    if (requestMode === "slow") {
      setTimeout(() => send(res, 200, json), 6000);
      return;
    }
    return send(res, 200, json);
  });
  server.setMode = (next) => {
    if (!MODES.includes(next)) {
      const err = new Error("unknown FAKE_MODE");
      err.code = "BAD_MODE";
      throw err;
    }
    current = next;
  };
  Object.defineProperty(server, "hits", { get() { return hits; } });
  return server;
}

export function listenFake(mode, port = PORT, host = HOST) {
  refuse(host);
  const server = createFake(mode);
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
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
    console.log("fake-magneto-api-v1129: unknown FAKE_MODE (use one of: " + MODES.join(", ") + ")");
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log("fake-magneto-api-v1129: mode=" + mode + " on http://" + HOST + ":" + PORT + " (dummy token only)");
  }).catch((e) => {
    console.log("fake-magneto-api-v1129: " + (e && e.message ? e.message : "listen failed"));
    process.exit(1);
  });
}

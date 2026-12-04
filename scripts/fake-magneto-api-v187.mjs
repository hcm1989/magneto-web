#!/usr/bin/env node
/**
 * v1.87 fake magneto-api for GET /telemetry/mystique/energy/months/cost?months=12.
 * Same shape as scripts/fake-magneto-api-v187.mjs. Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token
 * `dummy-v187-not-a-token` (anything else, or mode 401, is a 401). Never logs headers: one line per request with
 * the mode, the path and the query. Any path other than the months/cost path is 404; any query other than exactly
 * months=12 is a 422 (so a wrong upstream path fails loudly). Mode from env FAKE_MODE (default ok). An unknown mode
 * exits 2. Bodies are the verbatim output of the real builders at magneto-api eda9646e (scripts/fixtures/months-cost-bodies).
 * Not in CI.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v187-not-a-token";
export const MODES = [
  "ok", "mixed", "pending", "empty", "priced2", "midmonth", "wait", "tz", "401", "404", "422", "500", "502", "503", "504",
  "badjson", "badshape", "schema2", "hostile", "slow",
];
const PATHNAME = "/telemetry/mystique/energy/months/cost";
const QUERY = "months=12";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = path.join(root, "scripts/fixtures/months-cost-bodies");
const BODIES = {
  401: '{"detail":"Invalid token"}',
  404: '{"detail":"Not Found"}',
  422: '{"detail":[{"type":"less_than_equal","loc":["query","months"],"msg":"Input should be less than or equal to 13"}]}',
  500: '{"detail":"MAGNETO_API_TOKEN is not configured"}',
  502: "Bad Gateway",
  503: '{"detail":"unavailable"}',
  504: "Gateway Timeout",
  wait: '{"detail":"no energy snapshots yet"}',
  tz: '{"detail":"timezone unavailable"}',
};

function readFix(name) {
  return JSON.parse(fs.readFileSync(path.join(FIX, name + ".json"), "utf8"));
}

export function bodyFor(mode) {
  if (mode === "ok") return readFix("ok");
  if (mode === "mixed") return readFix("mixed");
  if (mode === "pending") return readFix("pending");
  if (mode === "empty") return readFix("young");
  if (mode === "priced2") return readFix("priced-2");
  if (mode === "midmonth") return readFix("mid-month");
  if (mode === "badshape") {
    const b = readFix("ok");
    b.months = b.months.slice(1);
    return b;
  }
  if (mode === "schema2") {
    const b = readFix("ok");
    b.schema_version = 2;
    return b;
  }
  if (mode === "hostile") {
    const b = readFix("mixed");
    const u = b.months.findIndex((r) => r.status === "unknown");
    b.months[u].reason = "<img src=x onerror=alert(9)> /var/lib/magneto-api/energy.db";
    b.source = "<img src=x onerror=alert(1)>";
    b.tz = "/var/lib/magneto-api/energy.db";
    b.path = "/var/lib/magneto-api/energy.db";
    b.snapshots.retention_days = "<script>alert(1)</script>";
    b.prices.rounding = "<img src=x onerror=alert(2)>";
    return b;
  }
  return null;
}

function send(res, status, body, extra) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...(extra || {}) });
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
    console.log(`mode=${requestMode} ${req.method} ${p}${q ? "?" + q : ""}`);
    if (req.method !== "GET" || p !== PATHNAME || requestMode === "404") return send(res, 404, BODIES[404]);
    if (req.headers.authorization !== "Bearer " + DUMMY || requestMode === "401") {
      return send(res, 401, BODIES[401], { "WWW-Authenticate": "Bearer" });
    }
    if (q !== QUERY || requestMode === "422") return send(res, 422, BODIES[422]);
    if (requestMode === "500") return send(res, 500, BODIES[500]);
    if (requestMode === "502") return send(res, 502, BODIES[502]);
    if (requestMode === "503") return send(res, 503, BODIES[503]);
    if (requestMode === "504") return send(res, 504, BODIES[504]);
    if (requestMode === "wait") return send(res, 503, BODIES.wait);
    if (requestMode === "tz") return send(res, 503, BODIES.tz);
    if (requestMode === "badjson") return send(res, 200, "{");
    const json = bodyFor(requestMode === "slow" ? "ok" : requestMode);
    if (!json) return send(res, 404, BODIES[404]);
    if (requestMode === "slow") {
      setTimeout(() => send(res, 200, JSON.stringify(json)), 6000);
      return;
    }
    return send(res, 200, JSON.stringify(json));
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
    console.log(`fake-magneto-api-v187: unknown FAKE_MODE (use one of: ${MODES.join(", ")})`);
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log(`fake-magneto-api-v187: mode=${mode} on http://${HOST}:${PORT} (dummy token only)`);
  }).catch((e) => {
    console.log(`fake-magneto-api-v187: ${e && e.message ? e.message : "listen failed"}`);
    process.exit(1);
  });
}

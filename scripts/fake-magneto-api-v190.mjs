#!/usr/bin/env node
/**
 * v1.90 fake magneto-api for GET /telemetry/mystique/energy/window?start=&end=.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v190-not-a-token`
 * (anything else, or mode 401, is a 401). Never logs headers: one line per request with
 * the mode, the method and the path. A query that is not start=YYYY-MM-DD&end=YYYY-MM-DD is 422.
 * Mode from env FAKE_MODE (default ok). An unknown mode exits 2.
 * Bodies are the verbatim output of build_window at magneto-api 3f35b57a. Not in CI.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v190-not-a-token";
export const MODES = [
  "ok", "zero", "tenths", "partial", "partial-start", "partial-both", "pending", "pending-yesterday", "future",
  "missing", "decreased", "wait", "tz", "401", "404", "422", "422list", "500", "502", "503", "504",
  "badjson", "badshape", "schema2", "hostile", "slow",
];
const PATHNAME = "/telemetry/mystique/energy/window";
const QUERY_RE = /^start=[0-9]{4}-[0-9]{2}-[0-9]{2}&end=[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = path.join(root, "scripts/fixtures/energy-window-bodies");
const BODIES = {
  401: '{"detail":"Invalid token"}',
  404: '{"detail":"Not Found"}',
  422: '{"detail":"bad date"}',
  "422list": '{"detail":[{"type":"string_pattern_mismatch","loc":["query","start"],"msg":"String should match pattern"}]}',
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
  if (mode === "ok") return readFix("ok-last-month");
  if (mode === "zero") return readFix("ok-zero");
  if (mode === "tenths") return readFix("ok-tenths");
  if (mode === "partial") return readFix("partial-late-end");
  if (mode === "partial-start") return readFix("partial-late-start");
  if (mode === "partial-both") return readFix("partial-late-both");
  if (mode === "pending") return readFix("pending-this-month-open");
  if (mode === "pending-yesterday") return readFix("pending-end-yesterday-no-today");
  if (mode === "future") return readFix("pending-future");
  if (mode === "missing") return readFix("unknown-missing-start");
  if (mode === "decreased") return readFix("unknown-decreased");
  if (mode === "badshape") {
    const b = readFix("ok-last-month");
    delete b.kwh;
    return b;
  }
  if (mode === "schema2") {
    const b = readFix("ok-last-month");
    b.schema_version = 2;
    return b;
  }
  if (mode === "hostile") {
    const b = readFix("unknown-decreased");
    b.reason = "<img src=x onerror=alert(9)>";
    b.tz = "Pacific/NotLisbon<img>";
    b.source = "<script>alert(1)</script>";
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
    console.log("mode=" + requestMode + " " + req.method + " " + p + (q ? "?" + q : ""));
    if (req.method !== "GET" || p !== PATHNAME || requestMode === "404") return send(res, 404, BODIES[404]);
    if (req.headers.authorization !== "Bearer " + DUMMY || requestMode === "401") {
      return send(res, 401, BODIES[401], { "WWW-Authenticate": "Bearer" });
    }
    if (!QUERY_RE.test(q)) return send(res, 422, BODIES[422]);
    if (requestMode === "422") return send(res, 422, BODIES[422]);
    if (requestMode === "422list") return send(res, 422, BODIES["422list"]);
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
    console.log("fake-magneto-api-v190: unknown FAKE_MODE (use one of: " + MODES.join(", ") + ")");
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log("fake-magneto-api-v190: mode=" + mode + " on http://" + HOST + ":" + PORT + " (dummy token only)");
  }).catch((e) => {
    console.log("fake-magneto-api-v190: " + (e && e.message ? e.message : "listen failed"));
    process.exit(1);
  });
}

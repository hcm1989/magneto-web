#!/usr/bin/env node
/**
 * v1.111 fake magneto-api for GET /telemetry/sabretooth/dht/history?window_s=N.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v1111-not-a-token`
 * (anything else, or mode 401, is a 401). Never logs headers: one line per request with
 * the mode, the method and the path. A query that is not window_s=N (canonical 60..86400) is 422.
 * Mode from env FAKE_MODE (default ok). An unknown mode exits 2.
 * Bodies are the verbatim TestClient output of magneto-api 58351f29. Not in CI.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v1111-not-a-token";
export const MODES = [
  "ok", "ok15", "ok6", "ok24", "single", "narrow", "nohum", "truncated", "building", "linkdown", "dst", "step",
  "wait", "401", "404", "422", "500", "502", "503",
  "badjson", "badshape", "schema2", "slow",
];
const PATHNAME = "/telemetry/sabretooth/dht/history";
const QUERY_RE = /^window_s=(?:[1-9][0-9]{1,4})$/;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = path.join(root, "scripts/fixtures/dht-history-bodies");
const BODIES = {
  401: '{"detail":"Invalid token"}',
  404: '{"detail":"Not Found"}',
  422: '{"detail":"bad window_s"}',
  500: '{"detail":"MAGNETO_API_TOKEN is not configured"}',
  502: "Bad Gateway",
  503: '{"detail":"unavailable"}',
  wait: '{"detail":"no live dht samples yet"}',
};

function readFix(name) {
  return JSON.parse(fs.readFileSync(path.join(FIX, name + ".json"), "utf8"));
}

export function bodyFor(mode) {
  if (mode === "ok") return readFix("ok-1h");
  if (mode === "ok15") return readFix("ok-15m");
  if (mode === "ok6") return readFix("ok-6h");
  if (mode === "ok24") return readFix("ok-24h");
  if (mode === "single") return readFix("single-sample");
  if (mode === "narrow") return readFix("narrow-60s-empty-200");
  if (mode === "nohum") return readFix("no-humidity");
  if (mode === "truncated") return readFix("truncated");
  if (mode === "building") return readFix("building");
  if (mode === "linkdown") return readFix("link-down");
  if (mode === "dst") return readFix("dst-spring");
  if (mode === "step") return readFix("wall-step-back");
  if (mode === "badshape") {
    const b = readFix("ok-1h");
    delete b.ring;
    return b;
  }
  if (mode === "schema2") {
    const b = readFix("ok-1h");
    b.schema_version = 2;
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
    if (q !== "" && !QUERY_RE.test(q)) return send(res, 422, BODIES[422]);
    if (q !== "") {
      const n = Number(q.slice("window_s=".length));
      if (!Number.isInteger(n) || n < 60 || n > 86400) return send(res, 422, BODIES[422]);
    }
    if (requestMode === "422") return send(res, 422, BODIES[422]);
    if (requestMode === "500") return send(res, 500, BODIES[500]);
    if (requestMode === "502") return send(res, 502, BODIES[502]);
    if (requestMode === "503") return send(res, 503, BODIES[503]);
    if (requestMode === "wait") return send(res, 503, BODIES.wait);
    if (requestMode === "badjson") return send(res, 200, "{");
    const windowS = q === "" ? 3600 : Number(q.slice("window_s=".length));
    const named = { 900: "ok-15m", 3600: "ok-1h", 21600: "ok-6h", 86400: "ok-24h", 60: "narrow-60s-empty-200" };
    const json = requestMode === "ok" || requestMode === "slow"
      ? readFix(named[windowS] || "ok-1h")
      : bodyFor(requestMode);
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
    console.log("fake-magneto-api-v1111: unknown FAKE_MODE (use one of: " + MODES.join(", ") + ")");
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log("fake-magneto-api-v1111: mode=" + mode + " on http://" + HOST + ":" + PORT + " (dummy token only)");
  }).catch((e) => {
    console.log("fake-magneto-api-v1111: " + (e && e.message ? e.message : "listen failed"));
    process.exit(1);
  });
}

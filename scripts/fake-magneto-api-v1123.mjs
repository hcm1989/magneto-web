#!/usr/bin/env node
/**
 * v1.123 fake magneto-api for GET /telemetry/mystique/power/continuity/gaps.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v1123-not-a-token`
 * (anything else, or mode 401, is a 401). Never logs headers: one line per request with
 * the mode, the method and the path. Query strings are echoed in the log line only.
 * Mode from env FAKE_MODE (default ok). An unknown mode exits 2.
 * Bodies are the verbatim TestClient output of magneto-api e4b5a50e. Not in CI.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v1123-not-a-token";
export const MODES = [
  "ok", "mixed", "broker", "silent", "continuous", "narrow", "limit", "ring",
  "401", "403", "404", "422", "500", "502", "503", "504",
  "badjson", "badshape", "schema2", "slow",
];
const PATHNAME = "/telemetry/mystique/power/continuity/gaps";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = path.join(root, "scripts/fixtures/power-continuity-gaps-bodies");
const BODIES = {
  401: '{"detail":"Missing or invalid Authorization header"}',
  403: '{"detail":"Forbidden"}',
  404: '{"detail":"Not Found"}',
  422: '{"detail":[{"type":"greater_than_equal"}]}',
  500: '{"detail":"MAGNETO_API_TOKEN is not configured"}',
  502: "Bad Gateway",
  503: '{"detail":"no power_w history yet"}',
  504: '{"detail":"timeout"}',
};

function readFix(name) {
  return JSON.parse(fs.readFileSync(path.join(FIX, name + ".json"), "utf8"));
}

export function bodyFor(mode) {
  if (mode === "ok" || mode === "slow" || mode === "mixed") return readFix("mixed_kinds_newest_first");
  if (mode === "broker") return readFix("broker_down_tail_api_gap");
  if (mode === "silent") return readFix("silent_tail_gap");
  if (mode === "continuous") return readFix("continuous_no_gaps");
  if (mode === "narrow") return readFix("narrow_window_no_gaps");
  if (mode === "limit") return readFix("limit_truncated");
  if (mode === "ring") return readFix("ring_cap_truncated");
  if (mode === "badshape") {
    const b = readFix("mixed_kinds_newest_first");
    delete b.gaps;
    return b;
  }
  if (mode === "schema2") {
    const b = readFix("mixed_kinds_newest_first");
    b.schema_version = 2;
    return b;
  }
  return null;
}

function send(res, status, body, extra) {
  res.writeHead(status, { "Content-Type": "application/json", ...(extra || {}) });
  res.end(body);
}

function applyQuery(json, q) {
  if (!json || typeof json !== "object") return json;
  const params = new URLSearchParams(q || "");
  const wRaw = params.get("window_s");
  const lRaw = params.get("limit");
  if (wRaw && /^[1-9][0-9]{0,4}$/.test(wRaw)) {
    const n = Number(wRaw);
    if (n >= 60 && n <= 3600) {
      json.window_s = n;
      if (json.window && typeof json.window === "object") json.window.window_s = n;
    }
  }
  if (lRaw && /^[1-9][0-9]{0,4}$/.test(lRaw)) {
    const n = Number(lRaw);
    if (n >= 1 && n <= 500) {
      json.limit = n;
      if (typeof json.total_gaps === "number" && Array.isArray(json.gaps)) {
        json.returned = Math.min(n, json.total_gaps);
        json.gaps = json.gaps.slice(0, json.returned);
        json.limit_truncated = json.total_gaps > n;
        json.truncated = !!(json.limit_truncated || json.ring_truncated);
      }
    }
  }
  return json;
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
    if (requestMode === "422") return send(res, 422, BODIES[422]);
    if (requestMode === "500") return send(res, 500, BODIES[500]);
    if (requestMode === "502") return send(res, 502, BODIES[502]);
    if (requestMode === "503") return send(res, 503, fs.readFileSync(path.join(FIX, "cold_start_503.json")));
    if (requestMode === "504") return send(res, 504, BODIES[504]);
    if (requestMode === "badjson") return send(res, 200, "{");
    const json = applyQuery(bodyFor(requestMode), q);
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
    console.log("fake-magneto-api-v1123: unknown FAKE_MODE (use one of: " + MODES.join(", ") + ")");
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log("fake-magneto-api-v1123: mode=" + mode + " on http://" + HOST + ":" + PORT + " (dummy token only)");
  }).catch((e) => {
    console.log("fake-magneto-api-v1123: " + (e && e.message ? e.message : "listen failed"));
    process.exit(1);
  });
}

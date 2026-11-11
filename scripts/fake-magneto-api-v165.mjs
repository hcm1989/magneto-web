#!/usr/bin/env node
/**
 * v1.65 fake magneto-api for GET /telemetry/mystique/energy/months.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v165-not-a-token`
 * (anything else, or mode 401, → 401). Never logs headers: one line per request
 * with the mode and the path. 200 bodies are the recorded files, byte for byte.
 * Mode from env FAKE_MODE (default ok). An unknown mode exits 2.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v165-not-a-token";
export const MODES = [
  "ok", "partial", "missing", "decreased", "pending", "cur-missing", "young",
  "first-after-snap", "whole-kwh", "today-missing",
  "503", "503tz", "500", "401", "422", "404", "schema2", "bad", "slow",
];
const FILE_MODES = new Set([
  "ok", "partial", "missing", "decreased", "pending", "cur-missing", "young",
  "first-after-snap", "whole-kwh", "today-missing",
]);
const PATHNAME = "/telemetry/mystique/energy/months";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BODY_DIR = path.join(root, "scripts/fixtures/energy-months-bodies");

/**
 * Fixed 422 body. The type stays less_than_equal even when months is below 12.
 * That matches the keys the API test asserts for the upper bound. The web never reads a 422 body.
 */
export const BODY_422 = '{"detail":[{"type":"less_than_equal","loc":["query","months"]}]}';
const SCHEMA2 = '{"schema_version":2,"months":[]}';
const BAD = '{"schema_version":1,"months":"nope"}';

export function recordedBytes(name) {
  return fs.readFileSync(path.join(BODY_DIR, `${name}.json`));
}

function monthsOf(reqUrl) {
  try {
    const all = new URL(reqUrl, "http://127.0.0.1").searchParams.getAll("months");
    if (all.length === 0) return 12;
    if (all.length === 1 && all[0] === "12") return 12;
    return null;
  } catch {
    return null;
  }
}

function send(res, status, body, extra) {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...(extra || {}),
  };
  res.writeHead(status, headers);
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
    const p = raw.split("?")[0];
    console.log(`mode=${requestMode} ${req.method} ${p}`);
    if (req.method !== "GET" || p !== PATHNAME || requestMode === "404") {
      return send(res, 404, '{"detail":"Not Found"}');
    }
    if (req.headers.authorization !== "Bearer " + DUMMY || requestMode === "401") {
      return send(res, 401, '{"detail":"Invalid token"}', { "WWW-Authenticate": "Bearer" });
    }
    if (requestMode === "503") return send(res, 503, '{"detail":"no energy snapshots yet"}');
    if (requestMode === "503tz") return send(res, 503, '{"detail":"timezone unavailable"}');
    if (requestMode === "500") return send(res, 500, '{"detail":"MAGNETO_API_TOKEN is not configured"}');
    if (requestMode === "422") return send(res, 422, BODY_422);
    if (monthsOf(raw) == null) return send(res, 422, BODY_422);
    if (requestMode === "schema2") return send(res, 200, SCHEMA2);
    if (requestMode === "bad") return send(res, 200, BAD);
    const file = requestMode === "slow" ? "ok" : requestMode;
    if (requestMode !== "slow" && !FILE_MODES.has(file)) return send(res, 404, '{"detail":"Not Found"}');
    const bytes = recordedBytes(file);
    if (requestMode === "slow") {
      setTimeout(() => {
        try {
          if (!res.writableEnded && !res.destroyed) send(res, 200, bytes);
        } catch {
          /* the 5 s client already stopped waiting */
        }
      }, 6000);
      return;
    }
    return send(res, 200, bytes);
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
    console.log(`fake-magneto-api-v165: unknown FAKE_MODE (use one of: ${MODES.join(", ")})`);
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log(`fake-magneto-api-v165: mode=${mode} on http://${HOST}:${PORT} (dummy token only)`);
  }).catch((e) => {
    console.log(`fake-magneto-api-v165: ${e && e.message ? e.message : "listen failed"}`);
    process.exit(1);
  });
}

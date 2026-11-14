#!/usr/bin/env node
/**
 * v1.71 fake magneto-api for GET /telemetry/mystique/energy/bill-check.
 * Binds 127.0.0.1:8765 ONLY. Accepts ONLY the dummy token `dummy-v171-not-a-token`
 * (anything else, or mode 401, → 401). Never logs headers: one line per request
 * with the mode and the path. 200 bodies (empty, rows, rows3, rows4, many) are
 * the fixture files, byte for byte. Mode from env FAKE_MODE. An unknown mode exits 2.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = 8765;
export const DUMMY = "dummy-v171-not-a-token";
export const MODES = [
  "401",
  "nobills",
  "invalid",
  "503bare",
  "503other",
  "503html",
  "empty",
  "rows",
  "rows3",
  "rows4",
  "many",
  "slow",
  "down",
];
const FILE_OF = {
  empty: "empty",
  rows: "rows",
  rows3: "rows3",
  rows4: "rows4",
  many: "many",
  slow: "rows3",
};
const PATHNAME = "/telemetry/mystique/energy/bill-check";
const SLOW_MS = 6000;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BODY_DIR = path.join(root, "scripts/fixtures/bill-check-bodies");
const BODY_401 = Buffer.from('{"detail":"Invalid token"}');
const BODY_NOBILLS = Buffer.from('{"detail":"no bills yet"}');
const BODY_INVALID = Buffer.from('{"detail":"bills invalid"}');
const BODY_OTHER = Buffer.from('{"detail":"Service Unavailable"}');
const BODY_HTML = Buffer.from("<!DOCTYPE html><html><body>unavailable</body></html>");
const BODY_404 = Buffer.from('{"detail":"Not Found"}');

export function recordedBytes(name) {
  return fs.readFileSync(path.join(BODY_DIR, `${name}.json`));
}

function send(res, status, body, extra) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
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
  const recorded = Object.fromEntries(
    Object.entries(FILE_OF).map(([k, name]) => [k, recordedBytes(name)]),
  );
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
    const finish = () => {
      if (req.method !== "GET" || p !== PATHNAME) return send(res, 404, BODY_404);
      if (requestMode === "down") {
        req.socket.destroy();
        return;
      }
      if (req.headers.authorization !== "Bearer " + DUMMY || requestMode === "401") {
        return send(res, 401, BODY_401, { "WWW-Authenticate": "Bearer" });
      }
      if (requestMode === "nobills") return send(res, 503, BODY_NOBILLS);
      if (requestMode === "invalid") return send(res, 503, BODY_INVALID);
      if (requestMode === "503other") return send(res, 503, BODY_OTHER);
      if (requestMode === "503bare") {
        res.writeHead(503, { "Cache-Control": "no-store", "Content-Length": "0" });
        res.end();
        return;
      }
      if (requestMode === "503html") {
        res.writeHead(503, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(BODY_HTML);
        return;
      }
      const body = recorded[requestMode];
      if (!body) return send(res, 404, BODY_404);
      return send(res, 200, body);
    };
    if (requestMode === "slow" && req.method === "GET" && p === PATHNAME) {
      setTimeout(finish, SLOW_MS);
      return;
    }
    finish();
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
  const mode = process.env.FAKE_MODE || "";
  if (!MODES.includes(mode)) {
    console.log(`fake-magneto-api-v171: unknown FAKE_MODE (use one of: ${MODES.join(", ")})`);
    process.exit(2);
  }
  listenFake(mode).then(() => {
    console.log(`fake-magneto-api-v171: mode=${mode} on http://${HOST}:${PORT} (dummy token only)`);
  }).catch((e) => {
    console.log(`fake-magneto-api-v171: ${e && e.message ? e.message : "listen failed"}`);
    process.exit(1);
  });
}

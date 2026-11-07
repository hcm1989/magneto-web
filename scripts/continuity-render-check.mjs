/**
 * Drives fetchMystiqueContinuity against a 127.0.0.1 fake, then renders the real card.
 * Prints one RESULT line. The dummy token stays in this process and is never printed.
 */
import { register } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DUMMY = "dummy-v159-not-a-token";
const PATHNAME = "/telemetry/mystique/power/continuity";

function scrub(s) {
  return String(s).split(DUMMY).join("[dummy]");
}

const reg = register("./continuity-ts-hook.mjs", { parentURL: import.meta.url });
if (reg && typeof reg.then === "function") await reg;

function listen() {
  let mode = "503";
  const server = http.createServer((req, res) => {
    const p = (req.url || "/").split("?")[0];
    if (req.method !== "GET" || p !== PATHNAME) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end('{"detail":"Not Found"}');
      return;
    }
    if (req.headers.authorization !== "Bearer " + DUMMY) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end('{"detail":"unauthorized"}');
      return;
    }
    if (mode === "503") {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end('{"detail":"no power_w history yet"}');
      return;
    }
    if (mode === "503other") {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end('{"detail":"something else"}');
      return;
    }
    if (mode === "504") {
      res.writeHead(504, { "Content-Type": "application/json" });
      res.end('{"detail":"gateway timeout"}');
      return;
    }
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end("{}");
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        reject(new Error("fake did not bind a loopback port"));
        return;
      }
      resolve({
        server,
        port: addr.port,
        setMode(next) {
          mode = next;
        },
      });
    });
  });
}

try {
  const srv = await listen();
  const base = `http://127.0.0.1:${srv.port}`;
  if (!base.startsWith("http://127.0.0.1:")) throw new Error("fake base is not loopback");
  process.env.MAGNETO_API_BASE_URL = base;
  process.env.MAGNETO_API_TOKEN = DUMMY;

  const { fetchMystiqueContinuity } = await import("../lib/magneto.ts");
  const ReactMod = await import("react");
  const React = ReactMod.default || ReactMod;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const CardMod = await import("../app/mystique-continuity-card.tsx");
  const Card = CardMod.default;
  const C = await import("../lib/continuity.mjs");
  const W = await import("../lib/waiting.mjs");

  const readFx = (name) => JSON.parse(fs.readFileSync(path.join(root, "scripts/fixtures/continuity-bodies", name + ".json"), "utf8"));
  const render = (result) => renderToStaticMarkup(React.createElement(Card, { initialResult: result }));

  const waiting = await fetchMystiqueContinuity(3600);
  srv.setMode("504");
  const red = await fetchMystiqueContinuity(3600);
  srv.setMode("503other");
  const other = await fetchMystiqueContinuity(3600);

  const happy = C.normalizeContinuity(readFx("ok"));
  const schema = C.normalizeContinuity(readFx("schema2"));
  const truncated = C.normalizeContinuity(readFx("truncated"));
  const driftBody = readFx("ok");
  driftBody.window.api_gap_s = 19.8;
  const drift = C.normalizeContinuity(driftBody);

  const out = {
    waiting: { ok: waiting.ok, error: waiting.error, stale: waiting.stale },
    waitingHtml: render(waiting),
    waitingColor: W.cardErrColor(waiting),
    waitingFlag: W.isWaiting(waiting.error),
    red: { ok: red.ok, error: red.error, stale: red.stale },
    redHtml: render(red),
    redColor: W.cardErrColor(red),
    other: { ok: other.ok, error: other.error },
    otherHtml: render(other),
    happyHtml: render(happy),
    schema: { ok: schema.ok, error: schema.error, keys: Object.keys(schema) },
    schemaHtml: render(schema),
    truncatedHtml: render(truncated),
    drift: { ok: drift.ok, error: drift.error, sumNote: drift.sumNote },
    driftHtml: render(drift),
  };
  srv.server.close();
  process.stdout.write("RESULT " + JSON.stringify(out) + "\n");
} catch (e) {
  console.error(scrub(e && e.stack ? e.stack : e));
  process.exit(1);
}

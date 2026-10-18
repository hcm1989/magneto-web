#!/usr/bin/env node
/** Local 503 API for verification. Binds 127.0.0.1 only. Never the Pi. */
import http from "node:http";
import fs from "node:fs";

const port = Number(process.env.VERIFY_STUB_PORT || 8765);
const dir = process.env.VERIFY_DIR || "/tmp/verify-magneto-web";
fs.mkdirSync(dir, { recursive: true });
const logPath = `${dir}/stub-requests.log`;
fs.writeFileSync(logPath, "");

const server = http.createServer((req, res) => {
  const line = `${new Date().toISOString()} ${req.method} ${req.url}\n`;
  fs.appendFileSync(logPath, line);
  const body = JSON.stringify({ detail: "no data yet" });
  res.writeHead(503, {
    "content-type": "application/json",
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
});

server.listen(port, "127.0.0.1", () => {
  fs.writeFileSync(`${dir}/stub.pid`, String(process.pid));
  console.log(`stub ready http://127.0.0.1:${port} pid ${process.pid}`);
});

---
name: verify-magneto-web
description: Drive the magneto-web Next.js cockpit in a browser against a loopback stub. Use when proving a cockpit change, a card, or a banner. Refuses the Pi, MQTT, and any non-loopback API.
---

# Verify magneto-web

The primary surface is the Next.js cockpit in the browser. Server routes under `app/api/` proxy the FastAPI token and are not a second product. There is no desktop app in this repo.

The default `MAGNETO_API_BASE_URL` in code is `http://192.168.68.109:8000`, the Pi. This skill never uses that host. Two runs can share a machine only on different ports. This recipe uses stub port 8765 and web port 3456. Pick other free ports and export them if those are taken. Do not drive a Next process you did not start.

## Launch

From the repo root. Node 20 and `npm ci` are already done when `node_modules/next` exists. There is no database and no migration.

```bash
mkdir -p /tmp/verify-magneto-web/evidence
export VERIFY_DIR=/tmp/verify-magneto-web
export VERIFY_STUB_PORT=8765
export VERIFY_WEB_URL=http://127.0.0.1:3456
export MAGNETO_API_BASE_URL=http://127.0.0.1:8765
export MAGNETO_API_TOKEN=verify
node .cursor/skills/verify-magneto-web/bin/stub-api.mjs
```

The stub is ready when it prints `stub ready http://127.0.0.1:8765`. Leave that process running. In another session:

```bash
export VERIFY_DIR=/tmp/verify-magneto-web
export MAGNETO_API_BASE_URL=http://127.0.0.1:8765
export MAGNETO_API_TOKEN=verify
npx next dev -H 127.0.0.1 -p 3456
```

Ready means Next printed `Ready` and `curl -fsS http://127.0.0.1:3456/` returns HTML whose `<h1>` is `Magneto — v1.22`. A port that accepts TCP while the first render is still waiting on the API is not ready. The stub answers 503 immediately so a render does not sit in the 5 second fetch timeout.

Record the Next pid:

```bash
echo $! > /tmp/verify-magneto-web/next.pid
```

Use that only if Next was started in the background from the same shell. If Next is in tmux, write the pid of the `next dev` process you started, not a pid found by process name.

## Doctor

```bash
export VERIFY_DIR=/tmp/verify-magneto-web
export MAGNETO_API_BASE_URL=http://127.0.0.1:8765
export VERIFY_WEB_URL=http://127.0.0.1:3456
node .cursor/skills/verify-magneto-web/bin/doctor.mjs
```

Doctor exits 0 only when both pids are alive, the API host is `127.0.0.1` or `localhost`, and the cockpit HTML contains the title and `id="cockpit-cards"`. It exits 1 if the API host is the Pi or any other machine. Run doctor before a drive whenever the page looks wrong.

## Drive

Headless Chrome. The cockpit's first paint is server-rendered. Client lines hydrate after that and call `/api/offline` and `/api/near-limit` on their own timers.

Chrome in this environment does not exit on its own. `timeout` stops it. Judge the HTML file, not Chrome's exit code. A missing `--user-data-dir` makes headless Chrome wait on a DevTools prompt.

```bash
rm -rf /tmp/verify-magneto-web/chrome-profile /tmp/verify-magneto-web/chrome-shot
timeout 25 google-chrome --headless=new --no-sandbox --disable-dev-shm-usage --disable-gpu \
  --user-data-dir=/tmp/verify-magneto-web/chrome-profile \
  --dump-dom "$VERIFY_WEB_URL/" \
  > /tmp/verify-magneto-web/evidence/cockpit.html
timeout 25 google-chrome --headless=new --no-sandbox --disable-dev-shm-usage --disable-gpu \
  --user-data-dir=/tmp/verify-magneto-web/chrome-shot \
  --window-size=1280,900 \
  --screenshot=/tmp/verify-magneto-web/evidence/cockpit.png \
  "$VERIFY_WEB_URL/"
```

Stable handles are in the feature files. Prefer `data-offline-banner`, `data-bill-check`, `data-energy-days`, `data-energy-hours`, `data-ingest-health`, `data-power-peak`, `data-today-token`, and the heading text. Do not click by coordinates.

## Evidence

Proof files stay in `/tmp/verify-magneto-web/evidence/`. Copy the stub log into that directory before cleanup:

```bash
cp /tmp/verify-magneto-web/stub-requests.log /tmp/verify-magneto-web/evidence/stub-requests.log
```

A proof shows the action and the resulting state. For the cockpit, keep the HTML and the screenshot. Confirm the stub log contains only paths this Next process requested, and that `MAGNETO_API_BASE_URL` was loopback. The stub returns 503 with `{"detail":"no data yet"}`. That is the API-down path. It does not populate energy, bills, or near-limit. Do not point the run at the Pi to fill those in.

## Cleanup

Kill the pids this run wrote. Do not kill by process name.

`npx next dev` is a session leader. The server is a child. Kill the process group, then the stub pid. Do not use `killall` or `pkill`.

```bash
kill -- "-$(cat /tmp/verify-magneto-web/next.pid)"
kill "$(cat /tmp/verify-magneto-web/stub.pid)"
```

Leave `/tmp/verify-magneto-web/evidence/` in place. A cleanup that deletes the HTML or the screenshot has failed.

## Helpers

- `node .cursor/skills/verify-magneto-web/bin/stub-api.mjs` starts the loopback 503 stub and writes `stub.pid` plus `stub-requests.log`.
- `node .cursor/skills/verify-magneto-web/bin/doctor.mjs` is the read-only check in Doctor.

Keep the map honest with `/maintain-verification-skill` when routes or labels change.

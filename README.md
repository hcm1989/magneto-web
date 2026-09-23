# magneto-web

QE CyberHome **Next.js** client — browser → Magneto FastAPI only.

Architecture: [`asteroid-m@ceabf2b`](https://github.com/hcm1989/asteroid-m/blob/ceabf2b/contracts/architecture.md) · magneto-api **v0.19** @ [`f395fec`](https://github.com/hcm1989/magneto-api/commit/f395fec) · freeze [`44702c4`](https://github.com/hcm1989/asteroid-m/commit/44702c4) · web **v0.17**.

## What it shows

| UI | Source |
| --- | --- |
| Health | `GET /health` |
| Mystique watts | `GET /telemetry/mystique/power` |
| Sabretooth status | `GET /telemetry/sabretooth/status` |
| Sabretooth DHT | `GET /telemetry/sabretooth/dht` |
| Sentinel door | `GET /telemetry/sabretooth/sentinel/door` → `door` OPEN\|CLOSED |
| Sentinel manual | `GET /telemetry/sabretooth/sentinel/manual` → `manual` ON\|OFF |
| Sentinel auto | `GET /telemetry/sabretooth/sentinel/auto` → `auto` ON\|OFF |
| Sentinel cmd_230v | `GET /telemetry/sabretooth/sentinel/cmd-230v` → `cmd_230v` ON\|OFF |

Server Components only (`lib/magneto.ts`). Token never reaches the browser (`MAGNETO_API_TOKEN` — never `NEXT_PUBLIC_*`).

## Env

`.env.local` (gitignored):

```
MAGNETO_API_BASE_URL=http://192.168.68.109:8000
MAGNETO_API_TOKEN=same-as-pi
```

## Run locally (Helder — Windows)

```bash
npm install
npm run dev   # http://localhost:3000
```

Bots do **not** install on Windows, deploy to Vercel, or the Pi. Helder merges and runs `npm run dev` himself.

## Ready-when (v0.20)

Browser Sentinel cards match Pi curls:

```bash
curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
  http://192.168.68.109:8000/telemetry/sabretooth/sentinel/door
curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
  http://192.168.68.109:8000/telemetry/sabretooth/sentinel/manual
curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
  http://192.168.68.109:8000/telemetry/sabretooth/sentinel/auto
curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
  http://192.168.68.109:8000/telemetry/sabretooth/sentinel/cmd-230v
```

Existing cards still ok — health, Mystique watts, Sabretooth status + DHT match prior Pi curls.

## Out of scope (v0.20)

Other 20 Sentinel leaves, new magneto-api routes, MQTT in the client, Tauri/desktop, HA, firmware, bot deploy / Windows install.

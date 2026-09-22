# magneto-web

QE CyberHome **Next.js** client — browser → Magneto FastAPI only.

Architecture: [`asteroid-m@ceabf2b`](https://github.com/hcm1989/asteroid-m/blob/ceabf2b/contracts/architecture.md) · FastAPI magneto-api (v0.11 Mystique + **v0.16** Sabretooth status/DHT) · web hello v0.12.

## What it shows

| UI | Source |
| --- | --- |
| Health | `GET /health` |
| Mystique watts | `GET /telemetry/mystique/power` |
| Sabretooth status | `GET /telemetry/sabretooth/status` |
| Sabretooth DHT | `GET /telemetry/sabretooth/dht` |

Server Components only (`lib/magneto.ts`). Token never reaches the browser (`MAGNETO_API_TOKEN` — never `NEXT_PUBLIC_*`).

## Env

`.env.local` (gitignored):

```
MAGNETO_API_BASE_URL=http://192.168.68.109:8000
MAGNETO_API_TOKEN=same-as-pi
```

## Run locally (Helder)

```bash
npm install
npm run dev   # http://localhost:3000
```

Bots do **not** deploy to Vercel or the Pi.

## Ready-when (v0.17)

Browser status + °C/% match:

```bash
curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
  http://192.168.68.109:8000/telemetry/sabretooth/status
curl -sS -H "Authorization: Bearer $MAGNETO_API_TOKEN" \
  http://192.168.68.109:8000/telemetry/sabretooth/dht
```

Mystique watts still match Pi curl. Health still ok.

## Out of scope (v0.17)

magneto-desktop, new magneto-api routes, MQTT, HA, firmware, Apocalypse, bot deploy.

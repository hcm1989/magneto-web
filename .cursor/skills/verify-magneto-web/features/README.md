# Magneto web verification map

Recipes for the cockpit a person opens in a browser. Read this index, then one feature file. The local stub answers 503. It does not stand in for a live house.

## Baseline preconditions

- Repo root, dependencies installed with `npm ci`.
- `MAGNETO_API_BASE_URL` is `http://127.0.0.1:8765` from this run's stub. Doctor rejects any other host.
- `MAGNETO_API_TOKEN=verify`.
- Web URL is `http://127.0.0.1:3456`.
- Evidence directory is `/tmp/verify-magneto-web/evidence/`.
- Do not drive a Next process this run did not start.

## Driving conventions

- Start from the 503 stub unless the feature names a different body.
- Prefer the `data-*` handles and the heading text in each feature file.
- Run Chrome with the flags in the skill's Drive section.
- The stub log is part of the proof. It must not show a request to `192.168.68.109`.

## Proof and skip reporting

- Save the HTML dump and the screenshot for the step you drove.
- A populated card that the 503 stub cannot produce is a failed journey. Say which precondition was missing.
- Do not mark a client line verified from the server HTML alone when the feature file says the text appears only after hydration.

## Features

- [Cockpit shell](./cockpit.md) is the heading, the health card, and the card stack on API down.
- [Offline banner](./offline-banner.md) is the device-status line above the groups.
- [Energy today](./energy-today.md) is the Mystique energy Today figure.
- [Bill check](./bill-check.md) is the bill card under Mystique.
- [Near limit](./near-limit.md) is the amber near-limit token on the device-status line.

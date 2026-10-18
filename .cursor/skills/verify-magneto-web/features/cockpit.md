# Cockpit shell

The page heading names the web version, and the health card says when the API did not answer. The card stack still renders.

## Sub-features

- heading. The `<h1>` text is `Magneto — v1.22` from `lib/web-version.mjs`.
- cite. The line under the heading ends with `web v1.22`.
- health-down. A 503 from `/health` shows `health HTTP 503` on the health card and `err` on the MQTT light.
- cards. `id="cockpit-cards"` is present.

## How to get to it (user POV)

- Open `http://127.0.0.1:3456/`.

## Driving it with headless Chrome

Preconditions: stub and Next are up, and doctor printed `doctor ok`.

- Open the home URL. Command: the Drive `dump-dom` and `--screenshot` commands in the skill, saved as `cockpit.html` and `cockpit.png`. Result: the HTML contains `<h1` and the text `Magneto — v1.22`, the text `web v1.22`, the text `health HTTP 503`, and `id="cockpit-cards"`.
- Read the stub log after the dump. Result: at least one line contains `GET /health`, and no line contains `192.168.68.109`.

## Gotchas

- The visible version is not `package.json`'s `0.12.0`. A proof that greps `package.json` and expects `1.22` is checking the wrong file.
- If the stub is down, each server fetch waits 5 seconds and the HTML dump is slow or empty. Start the stub first.
- The heading is server-rendered. You do not need to wait for hydration to read it.

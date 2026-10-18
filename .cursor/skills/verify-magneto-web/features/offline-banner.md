# Offline banner

A polite status line sits above the device groups. It takes no space when nothing is offline and no near-limit warning is held.

## Sub-features

- empty. With a fresh 503 body, the line is mounted and empty.
- raised. Two polls at least 120 seconds old raise `Mystique offline` text. The stub does not send ages, so this sub-feature stays unproved on the default stub.

## How to get to it (user POV)

- Open `http://127.0.0.1:3456/` and look above the device groups. The element is `p[data-offline-banner="1"]` with `aria-label="Device status"`.

## Driving it with headless Chrome

Preconditions: doctor ok. Wait until the stub log shows `GET /api/offline` or the upstream offline path, which means the client chain ran.

- Dump the DOM after `--virtual-time-budget=8000`. Result for the empty sub-feature: `data-offline-banner="1"` is present and `data-empty="1"` is present.
- Raised text. Result: the journey fails on this stub. The 503 body has no `live_age_s`, so the banner cannot raise.

## Gotchas

- The banner polls `/api/offline` on its own 30 second chain. It is not on the 12 second page refresh.
- An empty banner has zero height. A screenshot that looks blank there can still be a pass if `data-empty="1"` is set.

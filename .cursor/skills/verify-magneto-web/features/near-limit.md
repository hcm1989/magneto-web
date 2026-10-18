# Near limit

When power stays at or above 3105 W for 10 seconds, the device-status line shows an amber `Near limit` token. The number is the only amber part of that token.

## Sub-features

- quiet. No token while samples stay under the threshold.
- raised. `Near limit` appears after a 10 second hold. The default stub cannot raise it.

## How to get to it (user POV)

- Open `http://127.0.0.1:3456/`. The token is inside `p[data-offline-banner="1"]`.

## Driving it with headless Chrome

Preconditions: doctor ok.

- Dump the DOM. Result on the default stub: the banner element exists and its text does not include `Near limit`.
- Raised token. Result: the journey fails. The stub does not send power samples, and this skill must not call the Pi or publish MQTT to create a load.

## Gotchas

- The client polls `/api/near-limit` on a 10 second chain. It is not the 12 second cockpit tick and not `magneto-refresh`.
- Prices stay `0.1638` euro per kWh in `lib/eurh.mjs` and the near-limit thresholds stay in `lib/nearlimit.mjs`. This feature does not change either.

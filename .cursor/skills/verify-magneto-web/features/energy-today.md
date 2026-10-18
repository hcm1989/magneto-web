# Energy today

The Mystique energy Today block shows today's kilowatt hours to one decimal when the API returns a number.

## Sub-features

- figure. `Today N.N kWh` on `data-today-token="today"`.
- waiting. A 503 with no today payload shows an error or waiting line instead of a number.

## How to get to it (user POV)

- Open `http://127.0.0.1:3456/` and find the heading `Mystique energy Today`.

## Driving it with headless Chrome

Preconditions: doctor ok.

- Dump the home DOM. Result on the default stub: the heading `Mystique energy Today` is present, and `data-today-token="today"` is absent because the stub has no `today_kwh`.
- Populated figure. Result: the journey fails. The stub returns 503 and `{"detail":"no data yet"}`, which is not a today payload. Do not switch the base URL to the Pi to make this pass.

## Gotchas

- One decimal is the display rule. A whole number without `.0` on a fractional payload is a failure, once a payload exists.
- The hours strip under this block is `data-energy-hours="1"`. It is a different feature and stays empty on this stub.

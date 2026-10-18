# Bill check

The bill card lists up to three recent bills. It is a client island that fetches `/api/bill-check` on a 5 minute chain.

## Sub-features

- card. `section[data-bill-check="1"]` is on the page after hydration.
- rows. Up to three bills, newest `end` first, when the API returns rows.
- alert. A warning row sets `data-bill-alert="1"`.

## How to get to it (user POV)

- Open `http://127.0.0.1:3456/` and scroll to the bill card inside the Mystique group.

## Driving it with headless Chrome

Preconditions: doctor ok, and the dump used `--virtual-time-budget=8000` so the client effect can run.

- Dump the DOM with Chrome. Result: the card text is `bills unavailable`, and `data-bill-check="1"` is present after hydration. A `curl` of the server HTML can miss the section because it does not run the client effect.
- Rows and alert. Result: the journey fails on the default stub. There are no bill rows in a 503 body.

## Gotchas

- Do not treat a missing section in a `curl` of the first byte as a product bug. `curl` does not run the client effect. Use Chrome.
- The card must not hook `magneto-refresh`.

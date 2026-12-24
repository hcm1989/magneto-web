import { fetchSabretoothLedMode } from "@/lib/magneto";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** v1.117: server proxy for the read-only Sabretooth LED mode card (token stays server-side).
 * One handler, GET. Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read) implicitly.
 * POST, PUT, PATCH and DELETE are 405 on the built server.
 * Any query string is ignored and never forwarded: the upstream path is the constant /telemetry/sabretooth/led/mode. */
export async function GET() {
  const result = await fetchSabretoothLedMode();
  return Response.json(result, { headers: NO_STORE });
}

import { httpText } from "@/lib/errtext.mjs";
import { parseDhtHistoryWindow } from "@/lib/dht-history.mjs";
import { fetchSabretoothDhtHistory } from "@/lib/magneto";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** v1.111: server proxy for the read-only Sabretooth DHT history card (token stays server-side).
 * One handler, GET. Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read) implicitly.
 * POST, PUT, PATCH and DELETE are 405 on the built server.
 * Only window_s is read. Absent window_s defaults to 3600. A repeated or invalid value is 400 and never reaches Magneto.
 * Any other query parameter is ignored and never forwarded: the upstream URL is rebuilt from the validated integer. */
export async function GET(request: Request) {
  let windowS: number | null = null;
  try {
    windowS = parseDhtHistoryWindow(new URL(request.url).searchParams.getAll("window_s"));
  } catch {
    windowS = null;
  }
  if (windowS == null) {
    return Response.json({ ok: false, code: 400, error: httpText("dht history", 400) }, { status: 400, headers: NO_STORE });
  }
  const result = await fetchSabretoothDhtHistory(windowS);
  return Response.json(result, { headers: NO_STORE });
}

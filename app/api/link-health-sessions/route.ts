import { httpText } from "@/lib/errtext.mjs";
import { parseSessionsParams } from "@/lib/link-health-sessions.mjs";
import { fetchSabretoothLinkHealthSessions } from "@/lib/magneto";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** v1.141: server proxy for the read-only Sabretooth link-health sessions disclosure (token stays server-side).
 * One handler, GET. Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read) implicitly.
 * POST, PUT, PATCH and DELETE are 405 on the built server.
 * Only window_s and limit are read. Absent window_s defaults to 86400; absent limit defaults to 200.
 * A repeated or invalid value is 400 and never reaches Magneto.
 * Any other query parameter is ignored and never forwarded: the upstream URL is rebuilt from the validated integers. */
export async function GET(request: Request) {
  let parsed: { windowS: number; limit: number } | null = null;
  try {
    const params = new URL(request.url).searchParams;
    parsed = parseSessionsParams(params.getAll("window_s"), params.getAll("limit"));
  } catch {
    parsed = null;
  }
  if (parsed == null) {
    return Response.json({ ok: false, code: 400, error: httpText("link-health sessions", 400) }, { status: 400, headers: NO_STORE });
  }
  const result = await fetchSabretoothLinkHealthSessions(parsed.windowS, parsed.limit);
  return Response.json(result, { headers: NO_STORE });
}

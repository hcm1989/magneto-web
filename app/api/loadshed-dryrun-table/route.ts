import { fetchLoadshedDryrunTable } from "@/lib/magneto";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** v1.132: server proxy for the read-only load-shed dry-run priority table (token stays server-side).
 * One handler, GET. Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read) implicitly.
 * POST, PUT, PATCH and DELETE are 405 on the built server.
 * No query parameters are read. Any stray query parameter is ignored and never forwarded:
 * the upstream URL is the fixed path /loadshed/dryrun/table with no query string. */
export async function GET() {
  const result = await fetchLoadshedDryrunTable();
  return Response.json(result, { headers: NO_STORE });
}

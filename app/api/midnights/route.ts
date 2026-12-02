import { fetchMidnights } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v1.84: server proxy for the read-only midnight-readings card's own 300 s chain (token stays server-side).
 * GET only. The request URL is never read: the upstream path is a fixed literal, so no query can reach Magneto. */
export async function GET() {
  const result = await fetchMidnights();
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

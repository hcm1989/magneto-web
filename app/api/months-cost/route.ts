import { fetchMonthsCost } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v1.87: server proxy for the read-only months/cost card's own 300 s chain (token stays server-side).
 * One handler, GET. Next also answers HEAD (it runs GET: one upstream read) and OPTIONS (204, no upstream read) implicitly.
 * The request URL is never read: the upstream path is a fixed literal, so no query can reach Magneto. */
export async function GET() {
  const result = await fetchMonthsCost();
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

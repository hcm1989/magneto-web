import { fetchStatePersist } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v1.81: server proxy for the read-only state-saving card's own 30 s chain (token stays server-side). GET only. */
export async function GET() {
  const result = await fetchStatePersist();
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

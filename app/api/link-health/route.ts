import { fetchSabretoothLinkHealth } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v1.45: server proxy for the read-only Sabretooth link-health card's own 30 s chain (token stays server-side). GET only. */
export async function GET() {
  const result = await fetchSabretoothLinkHealth();
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

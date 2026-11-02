import { fetchSabretoothDhtStats } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v1.51: server proxy for the read-only Sabretooth DHT 1 h / 24 h card's own 30 s chain (token stays server-side). GET only. */
export async function GET() {
  const result = await fetchSabretoothDhtStats();
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

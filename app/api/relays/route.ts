import { fetchSabretoothRelays } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v1.28: server proxy for the read-only Relays card's own 10 s chain (token stays server-side). GET only. */
export async function GET() {
  const result = await fetchSabretoothRelays();
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

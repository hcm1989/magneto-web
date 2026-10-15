import { fetchMystiquePowerPeak } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v0.91: server proxy so the browser never sees MAGNETO_API_TOKEN. */
export async function GET() {
  const result = await fetchMystiquePowerPeak();
  return Response.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}

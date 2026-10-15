import { fetchLoadshedDryrun } from "@/lib/magneto";

export const dynamic = "force-dynamic";

/** v0.99: server proxy for the read-only load-shed dry-run line (token stays server-side). GET only. */
export async function GET() {
  const result = await fetchLoadshedDryrun();
  return Response.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}

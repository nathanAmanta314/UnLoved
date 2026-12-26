import { googleEnabled } from "@/lib/google";
export async function GET() {
  return Response.json(
    { data: await googleEnabled() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

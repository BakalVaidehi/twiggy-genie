import { endSession } from "@/lib/auth";

export async function POST(request: Request) {
  await endSession(request);
  return Response.json({ ok: true });
}

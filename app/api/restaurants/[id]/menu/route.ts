import { parseProfile } from "@/lib/commerce/params";
import { getMenu } from "@/lib/commerce/queries";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const profile = parseProfile(new URL(request.url).searchParams);
  if (!profile.success) return Response.json({ error: profile.error.issues }, { status: 400 });
  const result = await getMenu((await params).id, profile.data);
  if (!result) return Response.json({ error: "Restaurant not found" }, { status: 404 });
  return Response.json(result);
}

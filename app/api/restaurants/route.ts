import { parseFilters, parseProfile } from "@/lib/commerce/params";
import { searchRestaurants } from "@/lib/commerce/queries";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const profile = parseProfile(q);
  const filters = parseFilters(q);
  if (!profile.success) return Response.json({ error: profile.error.issues }, { status: 400 });
  if (!filters.success) return Response.json({ error: filters.error.issues }, { status: 400 });
  return Response.json({ restaurants: await searchRestaurants(profile.data, filters.data) });
}

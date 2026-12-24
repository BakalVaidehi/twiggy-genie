import { profileSchema, searchSchema } from "./core.ts";

// Temporary: the profile comes from the query string until login exists (Day 2).
export function parseProfile(q: URLSearchParams) {
  return profileSchema.safeParse({
    city: q.get("city"),
    diet: q.get("diet"),
    allergens: q.get("allergens")?.split(",").filter(Boolean) ?? [],
  });
}

export function parseFilters(q: URLSearchParams) {
  const num = (k: string) => (q.get(k) ? Number(q.get(k)) : undefined);
  return searchSchema.safeParse({
    query: q.get("query") ?? undefined,
    cuisine: q.get("cuisine") ?? undefined,
    veg: q.get("veg") === "true" || undefined,
    maxPrice: num("maxPrice"),
    minRating: num("minRating"),
    maxEtaMinutes: num("maxEtaMinutes"),
    minSpice: num("minSpice"),
    maxSpice: num("maxSpice"),
  });
}

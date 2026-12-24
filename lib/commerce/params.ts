import { searchSchema } from "./core.ts";

export function parseFilters(q: URLSearchParams) {
  const num = (k: string) => (q.get(k) ? Number(q.get(k)) : undefined);
  return searchSchema.parse({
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

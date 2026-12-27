import { z } from "zod";
import type { dishes, restaurants } from "../db/schema.ts";

export type Restaurant = typeof restaurants.$inferSelect;
export type Dish = typeof dishes.$inferSelect;
export type Point = { lat: number; lng: number };

export const ALLERGENS = ["dairy", "gluten", "soy", "peanut", "tree_nut", "egg", "shellfish"] as const;
export const DIETS = ["veg", "jain", "eggetarian", "nonveg"] as const;

// Unknown allergen names are rejected rather than ignored.
export const profileSchema = z.object({
  city: z.string().min(1),
  diet: z.enum(DIETS),
  allergens: z.array(z.enum(ALLERGENS)),
});
export type Profile = z.infer<typeof profileSchema>;

export const searchSchema = z.object({
  query: z.string().max(100).optional(),
  cuisine: z.string().max(50).optional(),
  veg: z.boolean().optional(),
  maxPrice: z.number().positive().optional(),
  minRating: z.number().min(0).max(5).optional(),
  maxEtaMinutes: z.number().positive().optional(),
  minSpice: z.number().int().min(1).max(5).optional(),
  maxSpice: z.number().int().min(1).max(5).optional(),
});
export type SearchFilters = z.infer<typeof searchSchema>;

export function isAllowed(d: Dish, p: Profile): boolean {
  if (d.allergens.some((a) => (p.allergens as string[]).includes(a))) return false;
  if (d.vegType === "egg" && p.allergens.includes("egg")) return false;
  switch (p.diet) {
    case "veg": return d.vegType === "veg";
    case "jain": return d.vegType === "veg" && d.jainFriendly;
    case "eggetarian": return d.vegType !== "nonveg";
    case "nonveg": return true;
  }
}

export function distanceKm(a: Point, b: Point): number {
  const rad = (n: number) => (n * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// shortcut: straight-line distance at 3 min/km, use a routing API if real addresses matter
export const etaMinutes = (prep: number, from: Point, to: Point) =>
  Math.ceil(prep + distanceKm(from, to) * 3);

// Used until a user has an address: the middle of the city's restaurants.
export function cityCentre(rs: Restaurant[]): Point {
  const mean = (k: "lat" | "lng") => rs.reduce((s, r) => s + r[k], 0) / rs.length;
  return { lat: mean("lat"), lng: mean("lng") };
}

// The profile already applies diet and allergies, and no dish name says "jain" or "gluten free".
const PROFILE_WORDS = /\b(?:(?:gluten|dairy|soy|peanut|tree[ _]?nut|nut|egg|shellfish)[ -]?free|jain|veg|vegetarian|food|dish(?:es)?|meal|dinner|lunch|options?)\b/g;
export const queryWords = (query = "") =>
  query.toLowerCase().replace(PROFILE_WORDS, " ").split(/[\s,]+/).filter(Boolean);

export function search(
  rs: Restaurant[], ds: Dish[], profile: Profile, f: SearchFilters,
  home = cityCentre(rs.filter((r) => r.city === profile.city)),
) {
  const words = queryWords(f.query);
  const byRestaurant = Map.groupBy(ds, (d) => d.restaurantId);

  return rs
    // shortcut: closed means is_open false; open_hours is not enforced so tests work at any time of day
    .filter((r) => r.city === profile.city && r.isOpen)
    .filter((r) => !f.cuisine || r.cuisine.toLowerCase() === f.cuisine.toLowerCase())
    .filter((r) => f.minRating === undefined || r.rating >= f.minRating)
    .flatMap((r) => {
      const matches = (byRestaurant.get(r.id) ?? [])
        .filter((d) => isAllowed(d, profile))
        .filter((d) => !f.veg || d.vegType === "veg")
        .filter((d) => f.maxPrice === undefined || d.price <= f.maxPrice)
        .filter((d) => f.minSpice === undefined || d.spiceLevel >= f.minSpice)
        .filter((d) => f.maxSpice === undefined || d.spiceLevel <= f.maxSpice)
        .filter((d) => {
          const text = `${d.name} ${r.name} ${r.cuisine}`.toLowerCase();
          return words.every((w) => text.includes(w));
        })
        .map((d) => ({ ...publicDish(d), etaMinutes: etaMinutes(d.prepMinutes, r, home) }))
        .filter((d) => f.maxEtaMinutes === undefined || d.etaMinutes <= f.maxEtaMinutes)
        .sort((a, b) => b.rating - a.rating || a.price - b.price);
      if (!matches.length) return [];
      return [{
        ...publicRestaurant(r),
        etaMinutes: Math.min(...matches.map((d) => d.etaMinutes)),
        dishes: matches.slice(0, 5),
      }];
    })
    .sort((a, b) => b.rating - a.rating || a.etaMinutes - b.etaMinutes)
    .slice(0, 10);
}

// Allow-list, so description can never leak into a response.
export const publicRestaurant = (r: Restaurant) => ({
  id: r.id, name: r.name, cuisine: r.cuisine, rating: r.rating,
  isOpen: r.isOpen, openHours: r.openHours,
});

export const publicDish = (d: Dish) => ({
  id: d.id, name: d.name, price: d.price, vegType: d.vegType,
  spiceLevel: d.spiceLevel, allergens: d.allergens, rating: d.rating,
});

export function menu(r: Restaurant, ds: Dish[], profile: Profile) {
  const allowed = ds.filter((d) => isAllowed(d, profile));
  return {
    restaurant: publicRestaurant(r),
    dishes: allowed.map(publicDish),
    hiddenCount: ds.length - allowed.length,
  };
}

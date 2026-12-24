import { eq, getTableColumns } from "drizzle-orm";
import { db } from "../db/index.ts";
import { dishes, restaurants } from "../db/schema.ts";
import { menu, search, type Profile, type SearchFilters } from "./core.ts";

export async function searchRestaurants(profile: Profile, filters: SearchFilters) {
  const rs = await db.select().from(restaurants).where(eq(restaurants.city, profile.city));
  if (!rs.length) return [];
  const ds = await db.select(getTableColumns(dishes)).from(dishes)
    .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
    .where(eq(restaurants.city, profile.city));
  return search(rs, ds, profile, filters);
}

export async function getMenu(restaurantId: string, profile: Profile) {
  const [r] = await db.select().from(restaurants).where(eq(restaurants.id, restaurantId));
  if (!r || r.city !== profile.city) return null;
  const ds = await db.select().from(dishes).where(eq(dishes.restaurantId, r.id));
  return menu(r, ds, profile);
}

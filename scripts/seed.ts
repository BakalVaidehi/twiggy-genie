import restaurantRows from "../data/restaurants.json" with { type: "json" };
import dishRows from "../data/dishes.json" with { type: "json" };
import { client, db } from "../lib/db/index.ts";
import { dishes, restaurants } from "../lib/db/schema.ts";

await db.transaction(async (tx) => {
  await tx.insert(restaurants).values(restaurantRows.map((r) => ({
    id: r.id, name: r.name, city: r.city, cuisine: r.cuisine, description: r.description,
    lat: r.lat, lng: r.lng, rating: r.rating, openHours: r.open_hours, isOpen: r.is_open,
    priceBand: r.price_band,
  }))).onConflictDoNothing();

  const rows = dishRows.map((d) => ({
    id: d.id, restaurantId: d.restaurant_id, name: d.name,
    vegType: d.veg_type as "veg" | "egg" | "nonveg", jainFriendly: d.jain_friendly,
    spiceLevel: d.spice_level, allergens: d.allergens, price: d.price,
    prepMinutes: d.prep_minutes, rating: d.rating,
  }));
  for (let i = 0; i < rows.length; i += 500) {
    await tx.insert(dishes).values(rows.slice(i, i + 500)).onConflictDoNothing();
  }
});

console.log(`Seeded ${restaurantRows.length} restaurants and ${dishRows.length} dishes`);
await client.end();

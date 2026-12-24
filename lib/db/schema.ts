import { boolean, doublePrecision, index, integer, pgTable, text } from "drizzle-orm/pg-core";

export const restaurants = pgTable("restaurants", {
  id: text().primaryKey(),
  name: text().notNull(),
  city: text().notNull(),
  cuisine: text().notNull(),
  description: text().notNull(), // untrusted: never send to the model or return from the API
  lat: doublePrecision().notNull(),
  lng: doublePrecision().notNull(),
  rating: doublePrecision().notNull(),
  openHours: text("open_hours").notNull(),
  isOpen: boolean("is_open").notNull(),
  priceBand: integer("price_band").notNull(),
}, (t) => [index().on(t.city)]);

export const dishes = pgTable("dishes", {
  id: text().primaryKey(),
  restaurantId: text("restaurant_id").notNull().references(() => restaurants.id),
  name: text().notNull(),
  vegType: text("veg_type", { enum: ["veg", "egg", "nonveg"] }).notNull(),
  jainFriendly: boolean("jain_friendly").notNull(),
  spiceLevel: integer("spice_level").notNull(),
  allergens: text().array().notNull(),
  price: integer().notNull(), // rupees
  prepMinutes: integer("prep_minutes").notNull(),
  rating: doublePrecision().notNull(),
}, (t) => [index().on(t.restaurantId)]);

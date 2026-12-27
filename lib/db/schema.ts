import { boolean, doublePrecision, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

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

export const users = pgTable("users", {
  id: uuid().primaryKey().defaultRandom(),
  email: text().notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  city: text().notNull(),
  address: text().notNull(),
  lat: doublePrecision(), // null means the city centre
  lng: doublePrecision(),
  diet: text({ enum: ["veg", "jain", "eggetarian", "nonveg"] }).notNull(),
  allergens: text().array().notNull(),
  budget: integer().notNull(),
});

export const apiTokens = pgTable("api_tokens", {
  hash: text().primaryKey(), // SHA-256 of the token; the token itself is never stored
  userId: uuid("user_id").notNull().references(() => users.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  idleMinutes: integer("idle_minutes"), // set for web logins; null for test tokens
});

export const cartItems = pgTable("cart_items", {
  userId: uuid("user_id").notNull().references(() => users.id),
  dishId: text("dish_id").notNull().references(() => dishes.id),
  quantity: integer().notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.dishId] })]);

export const confirmations = pgTable("confirmations", {
  id: uuid().primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id),
  cartHash: text("cart_hash").notNull(),
  highValueAsked: boolean("high_value_asked").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
});

export type OrderItem = { dishId: string; name: string; price: number; quantity: number };

export const orders = pgTable("orders", {
  id: uuid().primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id),
  confirmationId: uuid("confirmation_id").notNull().unique().references(() => confirmations.id),
  items: jsonb().$type<OrderItem[]>().notNull(),
  total: integer().notNull(),
  etaMinutes: integer("eta_minutes").notNull(),
  address: text().notNull(),
  placedAt: timestamp("placed_at", { withTimezone: true }).notNull(),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
});

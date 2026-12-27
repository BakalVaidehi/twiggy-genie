import { and, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { db } from "../db/index.ts";
import { cartItems, confirmations, dishes, orders, restaurants, users } from "../db/schema.ts";
import { cityCentre, etaMinutes, isAllowed, type Profile } from "./core.ts";
import { CANCEL_WINDOW_MS, cartHash, CONFIRMATION_MS, HIGH_VALUE, orderStatus, Refusal } from "./rules.ts";
import { pickUsual } from "./usual.ts";

export type User = typeof users.$inferSelect;
export const profileOf = (u: User) => ({ city: u.city, diet: u.diet, allergens: u.allergens }) as Profile;

type Db = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

const cartRows = (tx: Db, userId: string) =>
  tx.select({ quantity: cartItems.quantity, dish: dishes, restaurant: restaurants })
    .from(cartItems)
    .innerJoin(dishes, eq(cartItems.dishId, dishes.id))
    .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
    .where(eq(cartItems.userId, userId))
    .orderBy(dishes.id);

type Rows = Awaited<ReturnType<typeof cartRows>>;

function summary(user: User, rows: Rows) {
  const items = rows.map((r) => ({ dishId: r.dish.id, name: r.dish.name, price: r.dish.price, quantity: r.quantity }));
  const total = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const warnings: string[] = [];
  if (total > user.budget) warnings.push(`Total ₹${total} is above your budget of ₹${user.budget}`);
  if (total > HIGH_VALUE) warnings.push(`Total is above ₹${HIGH_VALUE}; ordering needs a second confirmation`);
  const restaurant = rows[0] ? { id: rows[0].restaurant.id, name: rows[0].restaurant.name } : null;
  return { restaurant, items, total, warnings };
}

// Run at preview and again at place: the profile or restaurant may have changed.
function assertOrderable(user: User, rows: Rows) {
  if (!rows.length) throw new Refusal("EMPTY_CART", "The cart is empty");
  for (const { dish, restaurant } of rows) {
    if (restaurant.city !== user.city) throw new Refusal("WRONG_CITY", `${restaurant.name} does not deliver to your city`);
    if (!restaurant.isOpen) throw new Refusal("RESTAURANT_CLOSED", `${restaurant.name} is closed`);
    if (!isAllowed(dish, profileOf(user))) {
      throw new Refusal("DIET_OR_ALLERGEN", `${dish.name} conflicts with your diet or allergies`);
    }
  }
}

export const viewCart = async (user: User) => summary(user, await cartRows(db, user.id));

// quantity is the new quantity for this dish, not an increment; 0 removes it.
export async function setCartItem(user: User, dishId: string, quantity: number) {
  const mine = and(eq(cartItems.userId, user.id), eq(cartItems.dishId, dishId));
  if (quantity === 0) {
    await db.delete(cartItems).where(mine);
    return viewCart(user);
  }
  const [found] = await db.select({ dish: dishes, restaurant: restaurants }).from(dishes)
    .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id)).where(eq(dishes.id, dishId));
  if (!found) throw new Refusal("NOT_FOUND", "No such dish");
  assertOrderable(user, [{ ...found, quantity }]);
  const current = await cartRows(db, user.id);
  if (current.some((r) => r.restaurant.id !== found.restaurant.id)) {
    throw new Refusal("DIFFERENT_RESTAURANT",
      `The cart has items from ${current[0].restaurant.name}. Remove them (quantity 0) first`);
  }
  await db.insert(cartItems).values({ userId: user.id, dishId, quantity })
    .onConflictDoUpdate({ target: [cartItems.userId, cartItems.dishId], set: { quantity } });
  return viewCart(user);
}

function eta(user: User, rows: Rows, cityRestaurants: (typeof restaurants.$inferSelect)[]) {
  const home = user.lat !== null && user.lng !== null ? { lat: user.lat, lng: user.lng } : cityCentre(cityRestaurants);
  return etaMinutes(Math.max(...rows.map((r) => r.dish.prepMinutes)), rows[0].restaurant, home);
}

const cityRows = (tx: Db, city: string) => tx.select().from(restaurants).where(eq(restaurants.city, city));

async function newConfirmation(tx: Db, userId: string, hash: string, highValueAsked: boolean) {
  const [c] = await tx.insert(confirmations).values({
    userId, cartHash: hash, highValueAsked, expiresAt: new Date(Date.now() + CONFIRMATION_MS),
  }).returning();
  return c;
}

export async function previewOrder(user: User) {
  const rows = await cartRows(db, user.id);
  assertOrderable(user, rows);
  const cart = summary(user, rows);
  const c = await newConfirmation(db, user.id, cartHash(cart.items, user.address), false);
  return {
    confirmationId: c.id, expiresAt: c.expiresAt.toISOString(), address: user.address,
    etaMinutes: eta(user, rows, await cityRows(db, user.city)), ...cart,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const invalid = () => new Refusal("INVALID_CONFIRMATION", "Confirmation id is unknown, used or expired. Preview again");

export async function placeOrder(user: User, confirmationId: string) {
  if (!UUID.test(confirmationId)) throw invalid();

  // A retry of a successful call returns the same order.
  const existing = async () => {
    const [o] = await db.select().from(orders)
      .where(and(eq(orders.confirmationId, confirmationId), eq(orders.userId, user.id)));
    return o && { status: "placed" as const, orderId: o.id, total: o.total };
  };
  const before = await existing();
  if (before) return before;

  return db.transaction(async (tx) => {
    // Claiming the row in one statement stops two calls from both using it.
    const [c] = await tx.update(confirmations).set({ usedAt: new Date() }).where(and(
      eq(confirmations.id, confirmationId), eq(confirmations.userId, user.id),
      isNull(confirmations.usedAt), gt(confirmations.expiresAt, new Date()),
    )).returning();
    if (!c) throw invalid();

    const rows = await cartRows(tx, user.id);
    assertOrderable(user, rows);
    const cart = summary(user, rows);
    if (cartHash(cart.items, user.address) !== c.cartHash) {
      throw new Refusal("CART_CHANGED", "The cart changed after the preview. Preview again");
    }
    if (cart.total > HIGH_VALUE && !c.highValueAsked) {
      const second = await newConfirmation(tx, user.id, c.cartHash, true);
      return { status: "needs_second_confirmation" as const, confirmationId: second.id, total: cart.total };
    }
    const [o] = await tx.insert(orders).values({
      userId: user.id, confirmationId: c.id, items: cart.items, total: cart.total,
      etaMinutes: eta(user, rows, await cityRows(tx, user.city)), address: user.address, placedAt: new Date(),
    }).returning();
    await tx.delete(cartItems).where(eq(cartItems.userId, user.id));
    return { status: "placed" as const, orderId: o.id, total: o.total };
  });
}

async function ownOrder(user: User, orderId: string) {
  const [o] = UUID.test(orderId)
    ? await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.userId, user.id)))
    : [];
  if (!o) throw new Refusal("NOT_FOUND", "No such order");
  return o;
}

export async function trackOrder(user: User, orderId: string) {
  const o = await ownOrder(user, orderId);
  return {
    orderId: o.id, status: orderStatus(o), items: o.items, total: o.total,
    etaMinutes: o.etaMinutes, placedAt: o.placedAt.toISOString(),
  };
}

export async function cancelOrder(user: User, orderId: string) {
  const o = await ownOrder(user, orderId);
  if (!o.cancelledAt) {
    const [done] = await db.update(orders).set({ cancelledAt: new Date() })
      .where(and(eq(orders.id, o.id), gt(orders.placedAt, new Date(Date.now() - CANCEL_WINDOW_MS))))
      .returning();
    if (!done) throw new Refusal("TOO_LATE", `Cannot cancel: the order is ${orderStatus(o)}`);
  }
  return { orderId: o.id, status: "CANCELLED" };
}

// Offered only if every dish can still be ordered by this user today.
export async function usualOrder(user: User) {
  const history = await db.select().from(orders)
    .where(and(eq(orders.userId, user.id), isNull(orders.cancelledAt)))
    .orderBy(desc(orders.placedAt)).limit(20);
  const usual = pickUsual(history);
  if (!usual) return null;
  const items = usual.order.items;
  const found = await db.select({ dish: dishes, restaurant: restaurants }).from(dishes)
    .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
    .where(inArray(dishes.id, items.map((i) => i.dishId)));
  const ok = found.length === items.length && found.every(({ dish, restaurant }) =>
    restaurant.isOpen && restaurant.city === user.city && isAllowed(dish, profileOf(user)));
  if (!ok) return null;
  return {
    restaurant: found[0].restaurant.name,
    times: usual.times,
    items: items.map((i) => ({ dishId: i.dishId, name: i.name, quantity: i.quantity })),
  };
}

// The user's own orders, newest first.
export async function orderHistory(user: User) {
  const rows = await db.select().from(orders).where(eq(orders.userId, user.id))
    .orderBy(desc(orders.placedAt)).limit(20);
  const ids = rows.flatMap((o) => o.items.map((i) => i.dishId));
  const names = ids.length
    ? await db.select({ dishId: dishes.id, name: restaurants.name }).from(dishes)
      .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id)).where(inArray(dishes.id, ids))
    : [];
  const restaurantOf = new Map(names.map((n) => [n.dishId, n.name]));
  return rows.map((o) => ({
    orderId: o.id, restaurant: restaurantOf.get(o.items[0].dishId) ?? "Restaurant",
    status: orderStatus(o), items: o.items, total: o.total, placedAt: o.placedAt.toISOString(),
  }));
}

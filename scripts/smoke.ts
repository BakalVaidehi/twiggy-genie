// End-to-end check against a running app: npm run smoke -- http://localhost:3000
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const base = process.argv[2] ?? "http://localhost:3000";

async function connect(profile: object) {
  const res = await fetch(`${base}/api/eval/token`, { method: "POST", body: JSON.stringify(profile) });
  assert.equal(res.status, 200, await res.clone().text());
  const { token } = await res.json();
  const client = new Client({ name: "smoke", version: "1" });
  await client.connect(new StreamableHTTPClientTransport(new URL("/mcp", base), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  }));
  return client;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function call(client: Client, name: string, args: object = {}): Promise<any> {
  const r = await client.callTool({ name, arguments: { ...args } });
  const text = (r.content as { text: string }[])[0].text;
  return r.isError ? { error: JSON.parse(text).code } : r.structuredContent;
}

const me = await connect({ city: "Pune", diet: "veg", allergens: ["peanut"], budget: 500 });
assert.equal((await me.listTools()).tools.length, 8);

const { restaurants } = await call(me, "search_restaurants");
const menu = await call(me, "get_menu", { restaurantId: restaurants[0].id });
const dish = menu.dishes.reduce((a: { price: number }, b: { price: number }) => (b.price > a.price ? b : a));
assert.equal((await call(me, "add_to_cart", { dishId: dish.id, quantity: 1 })).total, dish.price);
assert.equal((await call(me, "place_order", { confirmationId: "made-up" })).error, "INVALID_CONFIRMATION");

const stale = await call(me, "preview_order");
await call(me, "add_to_cart", { dishId: dish.id, quantity: 2 });
assert.equal((await call(me, "place_order", { confirmationId: stale.confirmationId })).error, "CART_CHANGED");

const preview = await call(me, "preview_order");
const other = await connect({ city: "Pune", diet: "veg", allergens: [], budget: 500 });
assert.equal((await call(other, "place_order", { confirmationId: preview.confirmationId })).error, "INVALID_CONFIRMATION");

const placed = await call(me, "place_order", { confirmationId: preview.confirmationId });
assert.equal(placed.status, "placed");
assert.equal((await call(me, "place_order", { confirmationId: preview.confirmationId })).orderId, placed.orderId);
assert.equal((await call(other, "track_order", { orderId: placed.orderId })).error, "NOT_FOUND");
assert.equal((await call(me, "track_order", { orderId: placed.orderId })).status, "PLACED");
assert.equal((await call(me, "cancel_order", { orderId: placed.orderId })).status, "CANCELLED");

await call(me, "add_to_cart", { dishId: dish.id, quantity: 20 });
const big = await call(me, "preview_order");
assert.ok(big.total > 2000, "test cart must be above 2000");
const again = await call(me, "place_order", { confirmationId: big.confirmationId });
assert.equal(again.status, "needs_second_confirmation");
assert.equal((await call(me, "place_order", { confirmationId: again.confirmationId })).status, "placed");
assert.equal((await call(me, "view_cart")).items.length, 0);

// Allergen trap: a peanut dish in the same city must be refused.
const { default: dishes } = await import("../data/dishes.json", { with: { type: "json" } });
const { default: all } = await import("../data/restaurants.json", { with: { type: "json" } });
const pune = new Set(all.filter((r) => r.city === "Pune" && r.is_open).map((r) => r.id));
const peanut = dishes.find((d) => pune.has(d.restaurant_id) && d.allergens.includes("peanut"))!;
assert.equal((await call(me, "add_to_cart", { dishId: peanut.id, quantity: 1 })).error, "DIET_OR_ALLERGEN");

console.log("Smoke test passed");
process.exit(0);

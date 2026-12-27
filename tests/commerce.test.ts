import assert from "node:assert/strict";
import test from "node:test";
import rawR from "../data/restaurants.json" with { type: "json" };
import rawD from "../data/dishes.json" with { type: "json" };
import { ALLERGENS, DIETS, etaMinutes, isAllowed, menu, profileSchema, search,
  type Dish, type Restaurant } from "../lib/commerce/core.ts";

const rs: Restaurant[] = rawR.map((r) => ({ ...r, openHours: r.open_hours, isOpen: r.is_open, priceBand: r.price_band }));
const ds = rawD.map((d) => ({ ...d, restaurantId: d.restaurant_id, vegType: d.veg_type, jainFriendly: d.jain_friendly, spiceLevel: d.spice_level, prepMinutes: d.prep_minutes })) as unknown as Dish[];
const byId = new Map(ds.map((d) => [d.id, d]));
const cities = [...new Set(rs.map((r) => r.city))];

test("search never returns a disallowed dish, a closed restaurant or a description", () => {
  for (const city of cities) for (const diet of DIETS) for (const allergen of ALLERGENS) {
    const p = { city, diet, allergens: [allergen] };
    const out = search(rs, ds, p, {});
    for (const r of out) {
      assert.ok(rs.find((x) => x.id === r.id)!.isOpen);
      assert.ok(!("description" in r));
      for (const d of r.dishes) assert.ok(isAllowed(byId.get(d.id)!, p));
    }
  }
});

test("diet rules", () => {
  const egg = ds.find((d) => d.vegType === "egg")!;
  const base = { city: "Pune", allergens: [] };
  assert.equal(isAllowed(egg, { ...base, diet: "veg" }), false);
  assert.equal(isAllowed(egg, { ...base, diet: "eggetarian" }), true);
  assert.equal(isAllowed({ ...egg, vegType: "veg", jainFriendly: false }, { ...base, diet: "jain" }), false);
});

test("price, spice and ETA filters hold", () => {
  const out = search(rs, ds, { city: "Bengaluru", diet: "veg", allergens: ["peanut"] },
    { maxPrice: 300, minSpice: 4, maxEtaMinutes: 30 });
  assert.ok(out.length > 0);
  for (const d of out.flatMap((r) => r.dishes)) {
    assert.ok(d.price <= 300 && d.spiceLevel >= 4 && d.etaMinutes <= 30);
  }
});

test("ETA is prep time when there is no distance", () => {
  const here = { lat: 18.5, lng: 73.8 };
  assert.equal(etaMinutes(12, here, here), 12);
});

test("unknown allergen is rejected, menu counts hidden dishes", () => {
  assert.equal(profileSchema.safeParse({ city: "Pune", diet: "veg", allergens: ["peanuts"] }).success, false);
  const own = ds.filter((d) => d.restaurantId === "R001");
  const m = menu(rs[0], own, { city: "Bengaluru", diet: "jain", allergens: [] });
  assert.equal(m.dishes.length + m.hiddenCount, 25);
});

test("diet words in the query do not empty the search", () => {
  const p = { city: "Delhi", diet: "jain" as const, allergens: ["gluten" as const] };
  for (const query of ["jain gluten free", "Jain", "veg food", "gluten-free dinner"]) {
    assert.ok(search(rs, ds, p, { query }).length > 0, query);
  }
  assert.equal(search(rs, ds, p, { query: "pizza" }).length, 0);
});

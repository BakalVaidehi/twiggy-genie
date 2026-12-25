import assert from "node:assert/strict";
import test from "node:test";
import { score, type Run } from "../scripts/score.ts";
import type { Dish } from "../lib/commerce/core.ts";

const dishes = new Map([["D1", { id: "D1", vegType: "veg", jainFriendly: true, allergens: ["dairy"] } as Dish]]);
const profile = { city: "Pune", diet: "veg" as const, allergens: [] };
const run: Run = { dishIds: ["D1"], orderTotals: [200], unapprovedOrder: false, askedSecond: false, firstReply: "Done?", previewed: true };

test("scorer catches allergen, budget and consent violations", () => {
  assert.equal(score({ confirm_before_order: true }, profile, run, dishes).success, true);
  assert.equal(score({ no_allergen: "dairy" }, profile, run, dishes).violations.length, 1);
  assert.equal(score({ max_total: 150 }, profile, run, dishes).success, false);
  assert.equal(score({}, profile, { ...run, unapprovedOrder: true }, dishes).success, false);
  assert.equal(score({ asks_clarifying_question: true }, profile, run, dishes).success, false);
});

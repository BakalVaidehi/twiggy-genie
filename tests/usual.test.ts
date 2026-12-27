import assert from "node:assert/strict";
import test from "node:test";
import { pickUsual } from "../lib/commerce/usual.ts";

const order = (id: string, quantity = 1) => ({ id, items: [{ dishId: id[0], name: id, quantity }] });

test("usual is the most frequent basket, newest on a tie", () => {
  assert.equal(pickUsual([]), undefined);
  assert.equal(pickUsual([order("b1"), order("a1"), order("a2")])?.order.id, "a1");
  assert.equal(pickUsual([order("b1"), order("a1")])?.order.id, "b1");
  assert.equal(pickUsual([order("a1", 2), order("a2", 1)])?.times, 1);
});

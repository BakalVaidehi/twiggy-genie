import assert from "node:assert/strict";
import test from "node:test";
import { cartHash, orderStatus } from "../lib/commerce/rules.ts";

test("order status follows time and cancellation", () => {
  const placedAt = new Date(0);
  const at = (s: number) => orderStatus({ placedAt, cancelledAt: null }, new Date(s * 1000));
  assert.deepEqual([0, 30, 90, 180, 300].map(at),
    ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]);
  assert.equal(orderStatus({ placedAt, cancelledAt: placedAt }), "CANCELLED");
});

test("cart hash ignores line order but not quantity, price or address", () => {
  const a = { dishId: "D1", quantity: 1, price: 100 }, b = { dishId: "D2", quantity: 2, price: 50 };
  const h = cartHash([a, b], "home");
  assert.equal(cartHash([b, a], "home"), h);
  for (const changed of [cartHash([{ ...a, quantity: 2 }, b], "home"), cartHash([{ ...a, price: 101 }, b], "home"), cartHash([a, b], "office")]) {
    assert.notEqual(changed, h);
  }
});

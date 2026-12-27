import assert from "node:assert/strict";
import test from "node:test";
import { mealNow } from "../lib/meal.ts";

test("meal follows Indian time", () => {
  const at = (ist: string) => mealNow(new Date(`2026-12-27T${ist}:00+05:30`)).name;
  assert.deepEqual(["05:00", "10:59", "11:00", "16:00", "19:00", "23:00", "00:30", "04:59"].map(at),
    ["breakfast", "breakfast", "lunch", "evening snack", "dinner", "late-night food", "late-night food", "late-night food"]);
});

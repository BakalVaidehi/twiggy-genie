import assert from "node:assert/strict";
import test from "node:test";
import type { UIMessage } from "ai";
import { statedLimit } from "../lib/agent/limit.ts";

const say = (...texts: string[]) =>
  texts.map((text, i) => ({ id: String(i), role: "user", parts: [{ type: "text", text }] }) as UIMessage);

test("reads price limits and ignores time limits", () => {
  assert.equal(statedLimit(say("a dessert under 150", "You choose.")), 150);
  assert.equal(statedLimit(say("spicy under ₹300 within 30 minutes")), 300);
  assert.equal(statedLimit(say("300 ke andar kuch")), 300);
  assert.equal(statedLimit(say("under 200", "actually below 400")), 400);
  assert.equal(statedLimit(say("under 200", "no price limit")), undefined);
  assert.equal(statedLimit(say("arrive within 30 minutes")), undefined);
});

test("reads Hinglish price limits and ignores times", () => {
  assert.equal(statedLimit(say("300 tak kuch teekha")), 300);
  assert.equal(statedLimit(say("250 rupees ke andar")), 250);
  assert.equal(statedLimit(say("30 minute tak chahiye")), undefined);
});

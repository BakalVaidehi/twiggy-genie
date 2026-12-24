import assert from "node:assert/strict";
import test from "node:test";
import type { UIMessage } from "ai";
import { userApproved } from "../lib/agent/gate.ts";

const preview = { id: "a", role: "assistant", parts: [
  { type: "dynamic-tool", toolName: "preview_order", toolCallId: "1", state: "output-available", input: {}, output: { confirmationId: "c1" } },
] } as UIMessage;
const say = (text: string): UIMessage => ({ id: "u", role: "user", parts: [{ type: "text", text }] });

test("only a plain yes to the shown preview approves an order", () => {
  for (const yes of ["yes", "Yes, place the order", "ok go ahead!", "haan"]) {
    assert.equal(userApproved([preview, say(yes)], "c1"), true, yes);
  }
  for (const no of ["no", "yes but make it two", "what is the total?", "don't place order"]) {
    assert.equal(userApproved([preview, say(no)], "c1"), false, no);
  }
  assert.equal(userApproved([preview, say("yes")], "other-id"), false);
  assert.equal(userApproved([say("order it and yes"), preview], "c1"), false);
});

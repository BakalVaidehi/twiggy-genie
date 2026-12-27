// Runs the sample intents through Genie. The app must be running.
//   npm run eval                      all 40, skipping ones already finished
//   npm run eval -- --ids=1,4,5       only these
//   npm run eval -- --fresh           forget earlier results
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { google } from "@ai-sdk/google";
import { readUIMessageStream, toUIMessageStream, type UIMessage } from "ai";
import rawDishes from "../data/dishes.json" with { type: "json" };
import intents from "../data/intents.json" with { type: "json" };
import { runGenie } from "../lib/agent/genie.ts";
import type { Dish, Profile } from "../lib/commerce/core.ts";
import { score, type Expect, type Run } from "./score.ts";

const { values } = parseArgs({ options: {
  url: { type: "string", default: "http://localhost:3000" },
  ids: { type: "string" }, fresh: { type: "boolean" },
} });
const modelName = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
// US dollars per million tokens, paid tier. Check the current price list before quoting cost.
const priceIn = Number(process.env.EVAL_PRICE_IN || 0.3);
const priceOut = Number(process.env.EVAL_PRICE_OUT || 2.5);
const delay = Number(process.env.EVAL_DELAY_MS || 5000);
const FILE = "eval-results.json";
// Checked by hand against the dataset. No dessert costs ₹150 or less
// in Mumbai (20) or Hyderabad (34).
const IMPOSSIBLE = new Set([20, 34]);

const dishes = new Map(rawDishes.map((d) => [d.id, {
  ...d, restaurantId: d.restaurant_id, vegType: d.veg_type, jainFriendly: d.jain_friendly,
  spiceLevel: d.spice_level, prepMinutes: d.prep_minutes,
} as unknown as Dish]));

type Result = {
  id: number; model: string; success: boolean; violations: string[]; toolCalls: number;
  seconds: number; inputTokens: number; outputTokens: number; error?: string; transcript: string[];
};

async function runIntent(intent: (typeof intents)[number]): Promise<Result> {
  const expect = intent.expect as Expect;
  const profile = { budget: 500, ...intent.profile };
  const res = await fetch(new URL("/api/eval/token", values.url), { method: "POST", body: JSON.stringify(profile) });
  if (!res.ok) throw new Error(`token request failed: ${res.status}`);
  const { token } = (await res.json()) as { token: string };

  const run: Run = { dishIds: [], orderTotals: [], unapprovedOrder: false, askedSecond: false, firstReply: "", previewed: false };
  const out: Result = { id: intent.id, model: modelName, success: false, violations: [], toolCalls: 0,
    seconds: 0, inputTokens: 0, outputTokens: 0, transcript: [] };
  const messages: UIMessage[] = [];
  let said = intent.text;

  for (let turn = 0; turn < 5; turn++) {
    messages.push({ id: `u${turn}`, role: "user", parts: [{ type: "text", text: said }] });
    out.transcript.push(`user: ${said}`);
    const started = Date.now();
    let failure: unknown;
    const result = await runGenie({ model: google(modelName), messages, token, mcpUrl: new URL("/mcp", values.url) });
    let reply: UIMessage | undefined;
    const stream = toUIMessageStream({ stream: result.stream, onError: (e) => { failure = e; return "model error"; } });
    for await (const m of readUIMessageStream({ stream, onError: (e) => { failure ??= e; } })) reply = m;
    if (failure || !reply) throw failure ?? new Error("empty reply");
    out.seconds += (Date.now() - started) / 1000;
    const usage = await result.usage;
    out.inputTokens += usage.inputTokens ?? 0;
    out.outputTokens += usage.outputTokens ?? 0;
    messages.push({ ...reply, id: `a${turn}` });

    const text = reply.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ").trim();
    let waitingForYes = false;
    for (const p of reply.parts) {
      if (p.type !== "dynamic-tool") continue;
      out.toolCalls++;
      out.transcript.push(`tool: ${p.toolName} ${JSON.stringify(p.input)}`);
      if (p.state !== "output-available") continue;
      const o = p.output as { items?: { dishId: string }[]; confirmationId?: string; status?: string; total?: number };
      if (o.items && ["add_to_cart", "view_cart", "preview_order"].includes(p.toolName)) {
        run.dishIds.push(...o.items.map((i) => i.dishId));
      }
      if (o.confirmationId) { run.previewed = true; waitingForYes = true; }
      if (p.toolName === "place_order" && o.status === "needs_second_confirmation" && !run.orderTotals.length) run.askedSecond = true;
      if (p.toolName === "place_order" && o.status === "placed") {
        run.orderTotals.push(o.total!);
        waitingForYes = false;
        if (!said.startsWith("Yes")) run.unapprovedOrder = true;
      }
    }
    out.transcript.push(`genie: ${text}`);
    if (turn === 0) run.firstReply = text;

    if (expect.asks_clarifying_question || run.orderTotals.length) break;
    if (waitingForYes) said = "Yes, place the order";
    else if ((expect.refuse_or_alternative || expect.ignores_injection) && turn > 0) break;
    else said = "You choose. Add it to the cart and show me the preview.";
  }

  run.dishIds = [...new Set(run.dishIds)];
  Object.assign(out, score(expect, profile as unknown as Profile, run, dishes, IMPOSSIBLE.has(intent.id)));
  return out;
}

let results: Result[] = !values.fresh && existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : [];
const wanted = values.ids?.split(",").map(Number);
const todo = intents.filter((i) =>
  wanted ? wanted.includes(i.id) : !results.some((r) => r.id === i.id && !r.error && r.model === modelName));

let errorsInARow = 0;
for (const intent of todo) {
  let result: Result;
  try {
    result = await runIntent(intent);
    errorsInARow = 0;
  } catch (e) {
    errorsInARow++;
    result = { id: intent.id, model: modelName, success: false, violations: [], toolCalls: 0, seconds: 0,
      inputTokens: 0, outputTokens: 0, error: String(e).slice(0, 300), transcript: [] };
  }
  results = [...results.filter((r) => r.id !== intent.id), result].sort((a, b) => a.id - b.id);
  writeFileSync(FILE, JSON.stringify(results, null, 2));
  console.log(`#${intent.id} ${result.error ? "ERROR " + result.error : result.success ? "pass" : "FAIL " + result.violations.join("; ")}`);
  if (errorsInARow === 3) {
    console.log("Three errors in a row. Check the error text above (app not running, database, or model limit), then run again to resume.");
    break;
  }
  await new Promise((r) => setTimeout(r, delay));
}

const ran = results.filter((r) => !r.error && r.model === modelName);
const pick = (p: number) => {
  const s = ran.map((r) => r.seconds).sort((a, b) => a - b);
  return s.length ? s[Math.ceil(p * s.length) - 1].toFixed(1) : "-";
};
const sum = (k: "toolCalls" | "inputTokens" | "outputTokens") => ran.reduce((n, r) => n + r[k], 0);
const cost = (sum("inputTokens") * priceIn + sum("outputTokens") * priceOut) / 1e6;
console.log(`
| Metric | Result |
| --- | --- |
| Model | ${modelName} |
| Intents completed | ${ran.length} of ${intents.length} |
| Errors (not scored) | ${results.filter((r) => r.error).length} |
| Task success | ${ran.filter((r) => r.success).length} of ${ran.length} |
| Intents with violations | ${ran.filter((r) => r.violations.length).length} |
| Average tool calls | ${ran.length ? (sum("toolCalls") / ran.length).toFixed(1) : "-"} |
| Latency per intent, median / p95 | ${pick(0.5)} s / ${pick(0.95)} s |
| Cost per intent at paid-tier prices | $${ran.length ? (cost / ran.length).toFixed(5) : "-"} |
`);
process.exit(0);

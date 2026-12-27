# Twiggy Genie

Order food in plain language, by typing or speaking, from the Genie web app or any MCP client. See [ARCHITECTURE.md](ARCHITECTURE.md).

**Live app:** https://twiggy-genie-nu-one.vercel.app

## Test login

Email: `test@gmail.com`  Password: `test@12345` (demo account, made-up data only)

## Setup

Needs Node 22.18 or newer, a Postgres database (Neon) and a Gemini API key.

```bash
npm install
cp .env.example .env   # fill in the values
npm run db:push
npm run db:seed
npm test
npm run dev
```

## Test token and MCP

```bash
curl -X POST https://twiggy-genie-nu-one.vercel.app/api/eval/token -d '{"diet":"veg","allergens":["peanut"],"city":"Pune","budget":500}'
```

The MCP endpoint is `/mcp` (Streamable HTTP). Send `Authorization: Bearer <token>`. To explore it, run `npx @modelcontextprotocol/inspector`.

Tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.

`npm run smoke -- <app address>` checks the whole ordering flow without using AI quota.

## Feature status

| Requirement | Status |
| --- | --- |
| M1 Sign-up, login, profile | Done; logout after 30 idle minutes (profile editing is API only) |
| M2 Commerce API | Done |
| M3 MCP server | Done; tools checked in MCP Inspector, ordering tested with the MCP SDK client |
| M4 Genie agent | Done |
| M5 Guardrails | Done for the saved profile; limits are in ARCHITECTURE.md |
| M6 Evals | Done; results below |
| Order history | Done: last 20 orders |
| G1 Streaming and tool trace | Done |
| G2 Preference memory | Done: offers your most frequent past order |
| G3 Live tracking | Partial: polled every 5 s, shown beside the chat |
| Bonus: voice ordering | Done (speech in and out; Chrome) |
| Bonus: time-of-day suggestions | Done (Indian time; weather not used) |
| Bonus: Hinglish | Done (Roman letters) |
| Bonus: group orders | Not built |

## Eval results

`npm run eval`, model gemini-3.5-flash-lite, 25 December 2026.

| Metric | First full run | Second full run |
| --- | --- | --- |
| Task success | 39 of 40 | 33 of 39 |
| Intents with violations | 1 | 0 |
| Average tool calls | 5.5 | 3.8 |
| Latency per intent, median / p95 | 26.1 s / 54.6 s | 22.0 s / 51.0 s |
| Cost per intent at paid-tier prices | $0.0076 | $0.0051 |

- Intent 34 broke a price limit in the first run. Price limits are now enforced in code.
- Five "Jain, gluten free" intents failed in the second run because search matched diet words against dish names. Fixed.
- The scorer now accepts "no order" for intents 20 and 34, which no dish can satisfy.
- The second run had one unscored model error.
- The final code has not had a full rerun because of free-tier limits, so no score is claimed for it.
- Violations are checked by code. For refusal and injection intents, success only means no violation and a reply.

## AI usage log

See [docs/ai-usage.md](docs/ai-usage.md).

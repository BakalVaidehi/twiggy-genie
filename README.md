# Twiggy Genie

Food ordering for MCP assistants and a built-in web agent.

## Setup

Needs Node 22.18 or newer and a Postgres database (Neon works).

```bash
npm install
cp .env.example .env   # then set DATABASE_URL
npm run db:push
npm run db:seed
npm test
npm run dev
```

## Test token and MCP

```bash
curl -X POST http://localhost:3000/api/eval/token -d '{"diet":"veg","allergens":["peanut"],"city":"Pune","budget":500}'
```

The MCP endpoint is `/mcp` (Streamable HTTP). Send `Authorization: Bearer <token>`.

With the app running, `npm run smoke -- http://localhost:3000` checks the whole ordering flow.

## Known limits

- No rate limit on sign-up, login or the test-token endpoint.
- A confirmation id proves a preview happened, not that a person said yes.
- The order simulator is accelerated: delivered 5 minutes after placing.

## Feature status

| Feature | Status |
| --- | --- |
| Search, filters, ETA, menus | Done |
| Auth, carts, orders, MCP server | Done |
| Genie chat, tool trace, cart panel, order status (polled every 5s) | Done |
| Eval script over the 40 sample intents | Written; results pending |

## Test logins

None yet.

## AI usage log

See [docs/ai-usage.md](docs/ai-usage.md).

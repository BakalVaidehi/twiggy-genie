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

Try: `http://localhost:3000/api/restaurants?city=Bengaluru&diet=veg&allergens=peanut&maxPrice=300&minSpice=4&maxEtaMinutes=30`

Menu: `http://localhost:3000/api/restaurants/R001/menu?city=Bengaluru&diet=veg`

## Feature status

| Feature | Status |
| --- | --- |
| Search, filters, ETA, menus | Done (profile passed in the query string until login exists) |
| Auth, carts, orders, MCP server | Not started |
| Genie agent, evals | Not started |

## Test logins

None yet.

## AI usage log

See [docs/ai-usage.md](docs/ai-usage.md).

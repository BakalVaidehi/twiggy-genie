# Architecture

One Next.js app holds the commerce API, the MCP server and the Genie web agent.

```mermaid
flowchart LR
  C[MCP clients] -->|bearer token| M["/mcp"]
  B[Browser] --> G["/api/chat (Genie)"]
  G -->|same token| M
  G --> L[Gemini]
  B --> R[REST API]
  M --> S[Commerce core: rules]
  R --> S
  S --> D[(Postgres on Neon)]
```

## Data model

```mermaid
erDiagram
  restaurants ||--o{ dishes : serves
  users ||--o{ api_tokens : has
  users ||--o{ cart_items : fills
  dishes ||--o{ cart_items : "is in"
  users ||--o{ confirmations : previews
  users ||--o{ orders : places
  confirmations ||--o| orders : authorises
```

Orders keep a snapshot of item names and prices. Order status is not stored: it is worked out from `placed_at` and `cancelled_at`.

## Ordering safely

1. `preview_order` stores a confirmation: user, hash of cart and address, 5-minute expiry.
2. `place_order` claims it with a single update, so it works once. It then rechecks diet, allergens, city, opening flag and the cart hash.
3. Above ₹2,000 the first call returns a new confirmation id instead of ordering.
4. Repeating a successful call returns the same order.

Genie adds one more check: `place_order` runs only if the user's latest message is a plain yes to a reply that showed that id.

Restaurant descriptions are never returned by the API or MCP tools, so injected text in them does not reach the model.

## Decide: ask or act

Genie asks one question when no dish, cuisine or taste is given. Otherwise it searches and proposes a cart. This is a prompt rule, measured by the evals, not enforced in code.

## Trade-offs and limits

| Choice | Cost |
| --- | --- |
| A confirmation id proves a preview, not human consent | External MCP clients rely on their own tool approval |
| From chat, only price limits are enforced in code (Genie) | An allergy typed in chat depends on the model; external MCP clients get no chat-limit check |
| Profile budget is a warning | Orders above it are allowed after a yes |
| Closed means `is_open: false` | `open_hours` is not enforced |
| Straight-line ETA at 3 min/km | Not real routing |
| Simulator based on elapsed time (delivered in 5 minutes) | Not real kitchen events |
| Stateless MCP server | No server-to-client notifications |
| Order status polled every 5 s | Not pushed into the chat |
| Token kept in `sessionStorage` | An httpOnly cookie would resist script attacks better |
| No rate limiting | Sign-up, login and test tokens can be abused |
| Chat history held in the browser | Lost on reload |

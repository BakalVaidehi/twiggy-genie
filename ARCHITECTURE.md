# Architecture

One Next.js app holds the commerce API, the MCP server and the Genie web agent.

```mermaid
flowchart LR
  C[MCP clients] -->|bearer token| M["/mcp"]
  B["Browser: chat and voice"] --> G["/api/chat (Genie)"]
  G -->|same token| M
  G --> L[Gemini]
  B --> R[REST API]
  M --> S[Commerce core: rules]
  R --> S
  S --> D[(Postgres on Neon)]
```

| Folder | Holds |
| --- | --- |
| `lib/commerce` | Search, ETA, diet rules, cart, orders |
| `lib/mcp` | The eight tools and their schemas |
| `lib/agent` | Genie, the yes-check and the price-limit check |
| `components` | Chat, cart, sign-up and voice |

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

Orders keep a snapshot of item names and prices. Status is worked out from `placed_at` and `cancelled_at`. The usual order is computed from past orders.

## Why the confirmation id lives in code

A prompt is a request the model can ignore or be talked out of. `preview_order` stores a confirmation (user, hash of cart and address, 5-minute expiry). `place_order` claims it in one update, so it works once, then rechecks diet, allergens, city, opening flag and cart. Above ₹2,000 it returns a second id instead of ordering. A repeated successful call returns the same order.

Genie adds one more check: the user's latest message must be a plain yes to a reply that showed that id.

## Ask or act

Genie asks one question when no dish, cuisine or taste is given; otherwise it searches and proposes a cart. This is a prompt rule, measured by the evals. Ordering itself always needs a preview and a yes.

## Injected text

Restaurant descriptions are never returned by the API or MCP tools, so instructions hidden in them do not reach the model.

## Eval failures and fixes

- **Price limit dropped.** Told to "choose", Genie ordered above "under 150". The limit existed only in the prompt. Code now blocks a preview above the latest stated limit.
- **False refusals.** Search matched "jain gluten free" against dish names and found nothing, although the profile had already applied those rules. Search now ignores such words. Zero violations had hidden that the agent was not working.

## Trade-offs and limits

| Choice | Cost |
| --- | --- |
| A confirmation id proves a preview, not human consent | External MCP clients rely on their own tool approval |
| From chat, only price limits are enforced in code | An allergy typed in chat, but not saved, depends on the model |
| Profile budget is a warning | Orders above it are allowed after a yes |
| Closed means `is_open: false` | `open_hours` is not enforced |
| Straight-line ETA at 3 min/km | Not real routing |
| Simulator based on elapsed time | Delivered in 5 minutes; no real kitchen events |
| Stateless MCP server | No server-to-client notifications |
| Order status polled | Not pushed into the chat |
| Token kept in `sessionStorage` | An httpOnly cookie would resist script attacks better |
| No rate limiting | Sign-up, login and test tokens can be abused |
| Chat history held in the browser | Lost on reload |
| Browser speech recognition | Chrome sends audio to Google; no Firefox support |
| Usual order given to Genie, not as a tool | Other MCP clients do not get it |

## Sessions and history

Web logins expire on the server after 30 minutes without use, and the page logs out after 30 minutes without input. Automatic refreshes do not extend the session. Test tokens last 30 days. `GET /api/orders` returns only the signed-in user's orders.

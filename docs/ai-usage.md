# AI usage log

Claude (Anthropic) wrote the PRD, the application code, the tests and these documents. I ran the setup, deployment and checks, and reported problems back.

| Date | Used for | What I did or checked |
| --- | --- | --- |
| 24 Dec 2026 | PRD, data layer, search, auth, orders, MCP server, Genie chat | Set up Neon and Vercel, ran tests, tried an order in the chat |
| 25 Dec 2026 | Eval script, fixes, README, ARCHITECTURE | Ran the evals and reported failures (price limit, false refusals) |
| 27 Dec 2026 | Voice, usual order, time-of-day suggestions, Hinglish, UI | Found the voice bug (one message per partial word); reported the features working |

The app itself uses Gemini (gemini-3.5-flash-lite) for the Genie chat.

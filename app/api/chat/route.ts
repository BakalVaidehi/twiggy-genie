import { google } from "@ai-sdk/google";
import { createUIMessageStreamResponse, toUIMessageStream } from "ai";
import { z } from "zod";
import { runGenie } from "@/lib/agent/genie";
import { userFor } from "@/lib/auth";
import { usualOrder } from "@/lib/commerce/orders";

export const maxDuration = 60;

const body = z.object({ messages: z.array(z.any()).min(1).max(100) });

export async function POST(request: Request) {
  const user = await userFor(request);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return new Response("GOOGLE_GENERATIVE_AI_API_KEY is not set on the server", { status: 500 });
  }
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  const result = await runGenie({
    model: google(process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"),
    messages: parsed.data.messages,
    token: request.headers.get("authorization")!.replace(/^Bearer /i, ""),
    mcpUrl: new URL("/mcp", request.url),
    usual: await usualOrder(user),
  });
  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      onError: (e) => {
        console.error(e);
        return "Genie could not answer. The model's free limit may be used up; try again shortly.";
      },
    }),
  });
}

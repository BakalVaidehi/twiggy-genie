import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { userFor } from "@/lib/auth";
import { createServer } from "@/lib/mcp/server";

// Stateless: a fresh server per request, bound to the token's user. Works on serverless hosting.
export async function POST(request: Request) {
  const user = await userFor(request);
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  }
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  await createServer(user).connect(transport);
  return transport.handleRequest(request);
}

const notAllowed = () => new Response(null, { status: 405, headers: { Allow: "POST" } });
export const GET = notAllowed;
export const DELETE = notAllowed;

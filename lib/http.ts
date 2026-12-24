import { z } from "zod";
import { userFor } from "./auth.ts";
import type { User } from "./commerce/orders.ts";
import { Refusal } from "./commerce/rules.ts";

export async function respond(work: () => Promise<unknown>) {
  try {
    return Response.json(await work());
  } catch (e) {
    if (e instanceof z.ZodError) return Response.json({ error: e.issues }, { status: 400 });
    if (e instanceof SyntaxError) return Response.json({ error: "Invalid JSON" }, { status: 400 });
    if (e instanceof Refusal) {
      const status = e.code === "NOT_FOUND" ? 404 : e.code === "BAD_LOGIN" ? 401 : 409;
      return Response.json({ code: e.code, error: e.message }, { status });
    }
    throw e;
  }
}

export async function asUser(request: Request, work: (user: User) => Promise<unknown>) {
  const user = await userFor(request);
  return user ? respond(() => work(user)) : Response.json({ error: "Unauthorized" }, { status: 401 });
}

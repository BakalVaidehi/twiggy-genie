import { createEvalUser, evalSchema } from "@/lib/auth";
import { respond } from "@/lib/http";

export const POST = (request: Request) =>
  respond(async () => ({ token: await createEvalUser(evalSchema.parse(await request.json())) }));

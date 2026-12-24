import { signup, signupSchema } from "@/lib/auth";
import { respond } from "@/lib/http";

export const POST = (request: Request) =>
  respond(async () => ({ token: await signup(signupSchema.parse(await request.json())) }));

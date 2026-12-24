import { credentialsSchema, login } from "@/lib/auth";
import { respond } from "@/lib/http";

export const POST = (request: Request) =>
  respond(async () => ({ token: await login(credentialsSchema.parse(await request.json())) }));

import { z } from "zod";
import { orderHistory, placeOrder } from "@/lib/commerce/orders";
import { asUser } from "@/lib/http";

const body = z.object({ confirmationId: z.string() });

export const POST = (request: Request) =>
  asUser(request, async (user) => placeOrder(user, body.parse(await request.json()).confirmationId));

export const GET = (request: Request) =>
  asUser(request, async (user) => ({ orders: await orderHistory(user) }));

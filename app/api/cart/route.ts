import { z } from "zod";
import { setCartItem, viewCart } from "@/lib/commerce/orders";
import { asUser } from "@/lib/http";

const body = z.object({ dishId: z.string(), quantity: z.number().int().min(0).max(20) });

export const GET = (request: Request) => asUser(request, viewCart);

export const POST = (request: Request) =>
  asUser(request, async (user) => {
    const { dishId, quantity } = body.parse(await request.json());
    return setCartItem(user, dishId, quantity);
  });

import { cancelOrder, trackOrder } from "@/lib/commerce/orders";
import { asUser } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

export const GET = (request: Request, { params }: Context) =>
  asUser(request, async (user) => trackOrder(user, (await params).id));

export const DELETE = (request: Request, { params }: Context) =>
  asUser(request, async (user) => cancelOrder(user, (await params).id));

import { usualOrder } from "@/lib/commerce/orders";
import { asUser } from "@/lib/http";

export const GET = (request: Request) => asUser(request, async (user) => ({ usual: await usualOrder(user) }));

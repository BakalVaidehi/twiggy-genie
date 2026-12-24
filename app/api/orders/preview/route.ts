import { previewOrder } from "@/lib/commerce/orders";
import { asUser } from "@/lib/http";

export const POST = (request: Request) => asUser(request, previewOrder);

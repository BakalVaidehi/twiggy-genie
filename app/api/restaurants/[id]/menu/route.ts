import { profileOf } from "@/lib/commerce/orders";
import { getMenu } from "@/lib/commerce/queries";
import { Refusal } from "@/lib/commerce/rules";
import { asUser } from "@/lib/http";

export const GET = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  asUser(request, async (user) => {
    const result = await getMenu((await params).id, profileOf(user));
    if (!result) throw new Refusal("NOT_FOUND", "Restaurant not found");
    return result;
  });

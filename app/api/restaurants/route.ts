import { parseFilters } from "@/lib/commerce/params";
import { profileOf } from "@/lib/commerce/orders";
import { searchRestaurants } from "@/lib/commerce/queries";
import { asUser } from "@/lib/http";

export const GET = (request: Request) =>
  asUser(request, async (user) => ({
    restaurants: await searchRestaurants(profileOf(user), parseFilters(new URL(request.url).searchParams)),
  }));

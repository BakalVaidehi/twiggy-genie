import { eq } from "drizzle-orm";
import { accountSchema, assertCity } from "@/lib/auth";
import type { User } from "@/lib/commerce/orders";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { asUser } from "@/lib/http";

const view = (u: User) => ({
  email: u.email, city: u.city, address: u.address, diet: u.diet, allergens: u.allergens, budget: u.budget,
});

export const GET = (request: Request) => asUser(request, async (user) => view(user));

export const PATCH = (request: Request) =>
  asUser(request, async (user) => {
    const changes = accountSchema.partial().parse(await request.json());
    if (changes.city) await assertCity(changes.city);
    if (!Object.keys(changes).length) return view(user);
    const [u] = await db.update(users).set(changes).where(eq(users.id, user.id)).returning();
    return view(u);
  });

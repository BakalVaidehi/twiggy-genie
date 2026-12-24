import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { ALLERGENS, DIETS } from "./commerce/core.ts";
import { Refusal } from "./commerce/rules.ts";
import { db } from "./db/index.ts";
import { apiTokens, restaurants, users } from "./db/schema.ts";

export const accountSchema = z.object({
  city: z.string().min(1),
  diet: z.enum(DIETS),
  allergens: z.array(z.enum(ALLERGENS)),
  budget: z.number().int().positive(),
  address: z.string().min(1).max(300),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});
export const credentialsSchema = z.object({ email: z.email().toLowerCase(), password: z.string().min(8).max(100) });
export const signupSchema = accountSchema.extend(credentialsSchema.shape);
export const evalSchema = accountSchema.pick({ city: true, diet: true, allergens: true, budget: true });

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const scrypt = (password: string, salt: string) => scryptSync(password, salt, 32);
const hashPassword = (p: string) => {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scrypt(p, salt).toString("hex")}`;
};

async function issueToken(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.insert(apiTokens).values({ hash: sha(token), userId, expiresAt: new Date(Date.now() + 30 * 864e5) });
  return token;
}

export async function assertCity(city: string) {
  const [r] = await db.select({ id: restaurants.id }).from(restaurants).where(eq(restaurants.city, city)).limit(1);
  if (!r) throw new Refusal("UNKNOWN_CITY", `We do not deliver to ${city}`);
}

export async function signup({ password, ...rest }: z.infer<typeof signupSchema>) {
  await assertCity(rest.city);
  const [u] = await db.insert(users).values({ ...rest, passwordHash: hashPassword(password) })
    .onConflictDoNothing().returning();
  if (!u) throw new Refusal("EMAIL_TAKEN", "That email is already registered");
  return issueToken(u.id);
}

export async function login({ email, password }: z.infer<typeof credentialsSchema>) {
  const [u] = await db.select().from(users).where(eq(users.email, email));
  const [salt, hash] = u?.passwordHash.split(":") ?? [];
  if (!hash || !timingSafeEqual(scrypt(password, salt), Buffer.from(hash, "hex"))) {
    throw new Refusal("BAD_LOGIN", "Wrong email or password");
  }
  return issueToken(u.id);
}

export async function createEvalUser(profile: z.infer<typeof evalSchema>) {
  await assertCity(profile.city);
  const [u] = await db.insert(users).values({
    ...profile, email: `${randomUUID()}@eval.invalid`, passwordHash: "!", address: "Test address",
  }).returning();
  return issueToken(u.id);
}

export async function userFor(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  const [row] = await db.select({ user: users }).from(apiTokens)
    .innerJoin(users, eq(apiTokens.userId, users.id))
    .where(and(eq(apiTokens.hash, sha(token)), gt(apiTokens.expiresAt, new Date())));
  return row?.user ?? null;
}

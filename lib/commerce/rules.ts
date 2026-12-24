import { createHash } from "node:crypto";

export const HIGH_VALUE = 2000;
export const CONFIRMATION_MS = 5 * 60_000;

// Accelerated simulator: seconds after placing at which each status starts.
const TIMELINE = [
  ["PLACED", 0], ["ACCEPTED", 30], ["PREPARING", 90], ["OUT_FOR_DELIVERY", 180], ["DELIVERED", 300],
] as const;

export function orderStatus(o: { placedAt: Date; cancelledAt: Date | null }, now = new Date()) {
  if (o.cancelledAt) return "CANCELLED";
  const seconds = (now.getTime() - o.placedAt.getTime()) / 1000;
  return TIMELINE.findLast(([, at]) => seconds >= at)?.[0] ?? "PLACED";
}

// Food can be cancelled until the kitchen starts.
export const CANCEL_WINDOW_MS = TIMELINE[2][1] * 1000;

export const cartHash = (lines: { dishId: string; quantity: number; price: number }[], address: string) =>
  createHash("sha256")
    .update(JSON.stringify([address, lines.map((l) => `${l.dishId}:${l.quantity}:${l.price}`).sort()]))
    .digest("hex");

export class Refusal extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

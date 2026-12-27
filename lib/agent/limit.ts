import type { UIMessage } from "ai";

// "under ₹300", "below 150 rs", "300 ke andar"; not "within 30 minutes".
const LIMIT = /(?:under|below|less than|within|up ?to|max(?:imum)?(?: of)?)\s*(?:₹|rs\.?|inr)?\s*(\d{2,6})(?!\d)(?!\s*(?:min|km))|(\d{2,6})\s*(?:rs\.?|rupees)?\s*(?:ke andar|ke under|se kam|tak\b)/gi;
const LIFTED = /no (?:price |budget )?limit|any price|price (?:doesn'?t|does not) matter/i;

/** The latest price limit the user has typed, if any. */
export function statedLimit(messages: UIMessage[]): number | undefined {
  let limit: number | undefined;
  for (const m of messages) {
    if (m.role !== "user") continue;
    const said = m.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ");
    if (LIFTED.test(said)) limit = undefined;
    for (const found of said.matchAll(LIMIT)) limit = Number(found[1] ?? found[2]);
  }
  return limit;
}

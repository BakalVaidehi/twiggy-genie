type Item = { dishId: string; name: string; quantity: number };

/** The basket ordered most often; a tie goes to the newest. Pass orders newest first. */
export function pickUsual<T extends { items: Item[] }>(history: T[]) {
  const seen = new Map<string, { order: T; times: number }>();
  for (const order of history) {
    const key = order.items.map((i) => `${i.dishId}x${i.quantity}`).sort().join();
    const entry = seen.get(key);
    if (entry) entry.times++;
    else seen.set(key, { order, times: 1 });
  }
  // sort is stable, so equal counts keep newest first
  return [...seen.values()].sort((a, b) => b.times - a.times)[0];
}

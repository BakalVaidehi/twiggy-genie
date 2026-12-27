// All delivery cities are in India, so the meal follows Indian time, not the server's.
const MEALS = [
  { from: 5, name: "breakfast", ideas: ["Idli or dosa for breakfast", "A light breakfast under ₹200"] },
  { from: 11, name: "lunch", ideas: ["Lunch that arrives in 30 minutes", "A filling lunch under ₹300"] },
  { from: 16, name: "evening snack", ideas: ["Chaat under ₹200", "Something sweet"] },
  { from: 19, name: "dinner", ideas: ["Paneer for dinner", "Something spicy under ₹300"] },
  { from: 23, name: "late-night food", ideas: ["Something that arrives fast", "A dessert I can eat"] },
];

export function mealNow(now = new Date()) {
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(now);
  const hour = Number(time.slice(0, 2));
  // Before 5 am it is still the late-night slot.
  const meal = MEALS.findLast((m) => hour >= m.from) ?? MEALS[MEALS.length - 1];
  return { time, name: meal.name, ideas: meal.ideas };
}

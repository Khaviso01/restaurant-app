import type { Order } from "../types/models";

// Calculate restaurant performance metrics, daily revenue,
// and popular meals from customer order records.
export function calculateAnalytics(orders: Order[]) {
  // Calculate revenue from delivered orders regardless of payment method.
  const delivered = orders.filter((order) => order.status === "Delivered");
  const revenue = delivered.reduce((total, order) => total + order.total, 0);

  // Generate daily revenue data for the last seven days, including today.
  const daily = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    const key = d.toLocaleDateString("en-CA");

    return {
      label: d.toLocaleDateString("en-ZA", { weekday: "short" }),

      // Group revenue by delivery date, falling back to the creation
      // date for older orders without a recorded delivery timestamp.
      value: delivered
        .filter(
          (order) =>
            new Date(order.deliveredAt || order.created).toLocaleDateString(
              "en-CA",
            ) === key,
        )
        .reduce((total, order) => total + order.total, 0),
    };
  });

  // Aggregate ordered quantities by food name, excluding cancelled orders.
  const byFood: Record<string, number> = {};

  orders
    .filter((o) => o.status !== "Cancelled")
    .forEach((o) =>
      o.lines.forEach((l) => {
        byFood[l.name] = (byFood[l.name] || 0) + l.quantity;
      }),
    );

  // Rank meals by total ordered quantity and retain the six most popular.
  const best = Object.entries(byFood)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  // Return aggregated metrics for dashboard cards and visualisations.
  return { delivered, revenue, daily, best };
}
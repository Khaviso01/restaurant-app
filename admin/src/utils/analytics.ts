import type { Order } from "../types/models";

// Revenue is the total value of delivered orders, regardless of payment method.
export function calculateAnalytics(orders: Order[]) {
  // Exclude pending and cancelled orders from delivered revenue.
  const delivered = orders.filter((order) => order.status === "Delivered");
  const revenue = delivered.reduce((total, order) => total + order.total, 0);

  // Group completed orders by delivery date. Older orders use their saved creation date.
  const daily = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    const key = d.toLocaleDateString("en-CA");
    return {
      label: d.toLocaleDateString("en-ZA", { weekday: "short" }),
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
  // Aggregate each meal's ordered quantity across the saved order snapshots.
  const byFood: Record<string, number> = {};
  orders
    .filter((o) => o.status !== "Cancelled")
    .forEach((o) =>
      o.lines.forEach((l) => {
        byFood[l.name] = (byFood[l.name] || 0) + l.quantity;
      }),
    );
  // Sort meal totals by popularity before selecting the highest-ranking items.
  const best = Object.entries(byFood)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  return { delivered, revenue, daily, best };
}

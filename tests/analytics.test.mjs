// Confirm the dashboard combines delivered order revenue across payment methods.
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateAnalytics } from "../admin/src/utils/analytics.ts";

const now = new Date();
const yesterday = new Date(now);
yesterday.setDate(now.getDate() - 1);
const older = new Date(now);
older.setDate(now.getDate() - 20);
const order = (status, total, mode, created = now, deliveredAt) => ({
  status, total, created: created.toISOString(),
  ...(deliveredAt ? { deliveredAt: deliveredAt.toISOString() } : {}),
  payment: { mode }, lines: [],
});

test("all delivered order values share one revenue total and chart", () => {
  // Mix payment modes and order statuses to exercise the combined revenue logic.
  const orders = [
    order("Delivered", 11400, "paystack-test", older, now),
    order("Delivered", 20300, "cash-on-delivery", yesterday, now),
    order("Delivered", 9500, "paystack-live", yesterday), // historical order without a delivery timestamp
    order("Delivered", 7500, "test-card", older),
    order("Pending", 50000, "paystack-live"),
    order("Preparing", 15000, "paystack-test"),
    order("Out for delivery", 5000, "cash-on-delivery"),
    order("Cancelled", 8000, "cash-on-delivery"),
  ];
  // Check the delivered total and chart independently of the payment method.
  const result = calculateAnalytics(orders);
  assert.equal(result.delivered.length, 4);
  assert.equal(result.revenue, 48700);
  assert.equal(result.daily.length, 7);
  assert.equal(result.daily.at(-1).value, 31700);
  assert.equal(result.daily.at(-2).value, 9500);
  assert.equal(result.daily.reduce((sum, day) => sum + day.value, 0), 41200);
  assert.equal(calculateAnalytics([]).revenue, 0);
});

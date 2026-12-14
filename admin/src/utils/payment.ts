import { Order } from "../types/models";
// Distinguish live Paystack, sandbox payments and cash on delivery.
export const paymentLabel = (payment: Order["payment"]) => {
  if (payment.mode === "simulation")
    return "Historical order · No payment collected";
  const card = payment.last4
    ? " · " + (payment.brand || "Card") + " •••• " + payment.last4
    : "";
  if (payment.mode === "paystack-test")
    return "Paystack · Test payment" + card + " · No charge";
  if (payment.mode === "paystack-live")
    return "Paystack · " + payment.status + card;
  if (payment.mode === "test-card")
    return "Test payment" + card + " · No charge";
  return "Cash on delivery · " + payment.status;
};

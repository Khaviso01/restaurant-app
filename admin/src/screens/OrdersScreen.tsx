import { useState } from "react";
import { View } from "react-native";
import { ConfirmModal } from "../components/common/ConfirmModal";
import { Button } from "../components/common/Button";
import { Empty } from "../components/common/EmptyState";
import { Heading } from "../components/common/Heading";
import { Field } from "../components/common/Input";
import { T } from "../components/common/Typography";
import { OrderCard } from "../components/orders/OrderCard";
import { states } from "../constants/orderStatuses";
import { s } from "../theme/styles";
import { Order } from "../types/models";

// Administrative order management screen for tracking customer orders,
// updating fulfilment statuses, and recording cash payments.
export function OrderManager({
  orders,
  update,
  markPaid,
}: {
  orders: Order[];
  markPaid: (id: string) => Promise<void>;
  update: (id: string, status: string) => Promise<void>;
}) {
  // Manage order filtering, search input, and active requests.
  const [filter, setFilter] = useState("All"),
    [search, setSearch] = useState(""),
    [busy, setBusy] = useState("");

  // Track the selected order awaiting cash payment confirmation.
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);

  // Filter orders by status, order ID, customer name, or email.
  const list = orders.filter(
    (o) =>
      (filter === "All" || filter === o.status) &&
      (o.id + " " + o.customerName + " " + o.customerEmail)
        .toLowerCase()
        .includes(search.toLowerCase()),
  );

  return (
    <>
      <Heading
        title="Order history"
        subtitle="View customer orders and update their fulfilment status."
      />

      <Field
        label="Search orders"
        value={search}
        onChangeText={setSearch}
        placeholder="Order ID or customer"
      />

      {/* Render available order status filters and highlight the active selection. */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {["All", ...states].map((st) => (
          <Button
            key={st}
            label={st}
            secondary={st !== filter}
            onPress={() => setFilter(st)}
          />
        ))}
      </View>

      {/* Display matching orders or an empty state when no results are found. */}
      {list.length ? (
        list.map((o) => (
          <OrderCard key={o.id} order={o}>
            <View style={s.line} />

            <T weight="semi">{o.customerName}</T>
            <T style={s.muted}>
              {o.customerEmail} · {o.phone}
            </T>

            <T weight="semi">Update status</T>

            {/* Provide fulfilment controls based on order and payment conditions. */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {states.map((st) => (
                <Button
                  key={st}
                  label={st}
                  secondary={st !== o.status}
                  disabled={
                    // Prevent conflicting updates and restrict status changes
                    // for completed cash payments and paid Paystack orders.
                    busy === o.id ||
                    (o.payment.mode === "cash-on-delivery" &&
                      o.payment.status === "Paid" &&
                      st !== "Delivered") ||
                    (o.payment.mode === "paystack-live" &&
                      o.payment.status === "Paid" &&
                      st === "Cancelled")
                  }
                  onPress={async () => {
                    setBusy(o.id);
                    await update(o.id, st);
                    setBusy("");
                  }}
                />
              ))}
            </View>

            {/* Allow cash payment recording only for delivered, unpaid cash orders. */}
            {o.status === "Delivered" &&
              o.payment.mode === "cash-on-delivery" &&
              o.payment.status !== "Paid" && (
                <Button
                  label="Record cash payment"
                  secondary
                  disabled={!!busy}
                  onPress={() => setPaymentOrder(o)}
                />
              )}
          </OrderCard>
        ))
      ) : (
        <Empty
          title="No matching orders"
          detail="New customer orders will appear here."
        />
      )}

      {/* Require explicit confirmation before recording a cash payment. */}
      <ConfirmModal
        visible={!!paymentOrder}
        title="Confirm cash received?"
        description="Only confirm once the customer has paid the full amount for this delivery."
        confirmLabel="Confirm payment"
        onCancel={() => setPaymentOrder(null)}
        onConfirm={async () => {
          if (!paymentOrder) return;

          // Capture the selected order ID before closing the confirmation modal.
          const id = paymentOrder.id;
          setPaymentOrder(null);

          setBusy(id);
          await markPaid(id);
          setBusy("");
        }}
      />
    </>
  );
}
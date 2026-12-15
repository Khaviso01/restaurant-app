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

// Filter incoming orders and expose fulfilment and payment management actions.
export function OrderManager({
  orders,
  update,
  markPaid,
}: {
  orders: Order[];
  markPaid: (id: string) => Promise<void>;
  update: (id: string, status: string) => Promise<void>;
}) {
  const [filter, setFilter] = useState("All"),
    [search, setSearch] = useState(""),
    [busy, setBusy] = useState("");
  // Remember which delivered order awaits staff confirmation of cash collection.
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);
  // Combine fulfilment status and search filters without changing order history.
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
      {list.length ? (
        list.map((o) => (
          <OrderCard key={o.id} order={o}>
            <View style={s.line} />
            <T weight="semi">{o.customerName}</T>
            <T style={s.muted}>
              {o.customerEmail} · {o.phone}
            </T>
            <T weight="semi">Update status</T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {states.map((st) => (
                <Button
                  key={st}
                  label={st}
                  secondary={st !== o.status}
                  disabled={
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
      <ConfirmModal
        visible={!!paymentOrder}
        title="Confirm cash received?"
        description="Only confirm once the customer has paid the full amount for this delivery."
        confirmLabel="Confirm payment"
        onCancel={() => setPaymentOrder(null)}
        onConfirm={async () => {
          if (!paymentOrder) return;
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

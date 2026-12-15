import { paymentLabel } from "../../utils/payment";
import React from "react";
import { View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { money } from "../../utils/pricing";
import { CardBox } from "../common/Card";
import { T } from "../common/Typography";

// Display order details with support for additional management actions.
export function OrderCard({
  order,
  children,
}: React.PropsWithChildren<{ order: Order }>) {
  return (
    <CardBox style={{ width: "100%" }}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        {/* Display a shortened order reference and localised creation date. */}
        <View>
          <T weight="semi" style={{ fontSize: 17 }}>
            #{order.id.slice(0, 8).toUpperCase()}
          </T>
          <T style={s.muted}>
            {new Date(order.created).toLocaleString("en-ZA")}
          </T>
        </View>

        {/* Highlight delivered orders using a distinct status background. */}
        <View
          style={{
            backgroundColor:
              order.status === "Delivered" ? "#E4F3E8" : color.canvas,
            paddingHorizontal: 10,
            paddingVertical: 7,
            borderRadius: 20,
          }}
        >
          <T weight="medium" style={{ fontSize: 12 }}>
            {order.status}
          </T>
        </View>
      </View>

      {/* Display ordered meals, quantities, prices, and selected modifiers. */}
      {order.lines.map((l, i) => (
        <View key={i} style={{ gap: 4 }}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <T style={{ flex: 1 }}>
              {l.quantity} × {l.name}
            </T>
            <T>{money(l.total)}</T>
          </View>

          {l.options.length > 0 && (
            <T style={{ fontSize: 12, color: color.muted }}>
              {l.options.map((o) => o.name).join(" · ")}
            </T>
          )}
        </View>
      ))}

      <View style={s.line} />

      {/* Present delivery information, payment details, and the order total. */}
      <T style={s.muted}>Delivery: {order.address}</T>
      <T style={s.muted}>{paymentLabel(order.payment)}</T>

      <View style={[s.row, { justifyContent: "space-between" }]}>
        <T weight="semi">Total</T>
        <T weight="semi" style={{ fontSize: 19 }}>
          {money(order.total)}
        </T>
      </View>

      {/* Allow parent components to inject order-specific management controls. */}
      {children}
    </CardBox>
  );
}
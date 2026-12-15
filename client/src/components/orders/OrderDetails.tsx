import { paymentLabel } from "../../utils/payment";
import { View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { money } from "../../utils/pricing";
import { T } from "../common/Typography";

// Render the historical order snapshot, including its original customisations.
export function OrderDetails({
  order,
  showTotal = true,
}: {
  order: Order;
  showTotal?: boolean;
}) {
  return (
    <View style={{ gap: 14 }}>
      {order.lines.map((line, index) => (
        <View key={index} style={{ gap: 4 }}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <T style={{ flex: 1, minWidth: 0 }}>
              {line.quantity} × {line.name}
            </T>
            <T>{money(line.total)}</T>
          </View>
          {line.options.length > 0 && (
            <T style={{ fontSize: 12, color: color.muted }}>
              {line.options.map((option) => option.name).join(" · ")}
            </T>
          )}
        </View>
      ))}
      <View style={s.line} />
      <T style={s.muted}>Delivery: {order.address}</T>
      <T style={s.muted}>{paymentLabel(order.payment)}</T>
      {showTotal ? (
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <T weight="semi">Total</T>
          <T weight="semi" style={{ fontSize: 19 }}>
            {money(order.total)}
          </T>
        </View>
      ) : (
        // The total is already visible in the expandable row's summary.
        <View style={{ gap: 7 }}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <T style={s.muted}>Subtotal</T>
            <T>{money(order.subtotal)}</T>
          </View>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <T style={s.muted}>Delivery fee</T>
            <T>{money(order.deliveryFee)}</T>
          </View>
        </View>
      )}
    </View>
  );
}

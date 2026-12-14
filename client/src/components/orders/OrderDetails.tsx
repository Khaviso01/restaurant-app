import { paymentLabel } from "../../utils/payment";
import { View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { money } from "../../utils/pricing";
import { T } from "../common/Typography";

// Display historical order details, including original meal customisations,
// delivery information, payment method, and pricing.
export function OrderDetails({
  order,
  showTotal = true,
}: {
  order: Order;
  showTotal?: boolean;
}) {
  return (
    <View style={{ gap: 14 }}>
      {/* Render each order item with its quantity, name, and original price. */}
      {order.lines.map((line, index) => (
        <View key={index} style={{ gap: 4 }}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <T style={{ flex: 1, minWidth: 0 }}>
              {line.quantity} × {line.name}
            </T>
            <T>{money(line.total)}</T>
          </View>

          {/* Display selected meal customisations only when available. */}
          {line.options.length > 0 && (
            <T style={{ fontSize: 12, color: color.muted }}>
              {line.options.map((option) => option.name).join(" · ")}
            </T>
          )}
        </View>
      ))}

      <View style={s.line} />

      {/* Display the original delivery address and formatted payment method. */}
      <T style={s.muted}>Delivery: {order.address}</T>
      <T style={s.muted}>{paymentLabel(order.payment)}</T>

      {/* Conditionally display the order total or a detailed pricing breakdown. */}
      {showTotal ? (
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <T weight="semi">Total</T>
          <T weight="semi" style={{ fontSize: 19 }}>
            {money(order.total)}
          </T>
        </View>
      ) : (
        // Avoid repeating the total when it is already visible
        // in the expandable order summary.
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
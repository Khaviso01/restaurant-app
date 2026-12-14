import { paymentLabel } from "../../utils/payment";
import { CreditCard, MapPin } from "lucide-react-native";
import { View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { money } from "../../utils/pricing";
import { T } from "../common/Typography";
import { ImageFood } from "../food/FoodImage";
import { OrderStatus } from "./OrderStatus";

// Display the confirmed order receipt using the exact items,
// prices, and delivery details returned by the API.
export function OrderReceipt({ order }: { order: Order }) {
  const { tablet } = useLayout();

  return (
    <View style={{ gap: tablet ? 14 : 10 }} testID="confirmation-receipt">
      {/* Receipt heading and current order status. */}
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <T
          weight="semi"
          style={{ fontSize: 21, letterSpacing: -0.6, flexShrink: 1 }}
        >
          Order summary
        </T>
        <OrderStatus status={order.status} compact onCanvas />
      </View>

      <View style={s.line} />

      {/* Render purchased meals with their images, quantities and prices. */}
      <View style={{ gap: 12 }}>
        {order.lines.map((line, index) => (
          <View
            key={index}
            testID="receipt-line"
            style={{ flexDirection: "row", alignItems: "center", gap: 11 }}
          >
            <ImageFood
              food={line.image}
              style={{
                width: tablet ? 55 : 50,
                height: tablet ? 55 : 50,
                aspectRatio: 1,
                borderRadius: 11,
                flexShrink: 0,
              }}
            />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <T weight="medium" style={{ lineHeight: 19 }}>
                {line.quantity} × {line.name}
              </T>

              {/* Display meal customisations only when options were selected. */}
              {!!line.options.length && (
                <T style={{ color: color.muted, fontSize: 12, lineHeight: 17 }}>
                  {line.options.map((option) => option.name).join(" · ")}
                </T>
              )}
            </View>
            <T weight="medium" style={{ flexShrink: 0 }}>
              {money(line.total)}
            </T>
          </View>
        ))}
      </View>

      <View style={s.line} />

      {/* Present the confirmed pricing breakdown without recalculating totals. */}
      <View style={{ gap: tablet ? 9 : 7 }}>
        <ReceiptAmount label="Subtotal" cents={order.subtotal} />
        <ReceiptAmount label="Delivery fee" cents={order.deliveryFee} />
        <View style={s.line} />
        <ReceiptAmount label="Grand total" cents={order.total} total />
      </View>

      <View style={s.line} />

      {/* Arrange delivery and payment details responsively across screen sizes. */}
      <View
        style={{
          flexDirection: tablet ? "row" : "column",
          gap: tablet ? 18 : 12,
        }}
      >
        {/* Display the delivery address associated with the confirmed order. */}
        <View
          style={{
            flex: tablet ? 1 : undefined,
            flexDirection: "row",
            gap: 10,
            minWidth: 0,
          }}
        >
          <MapPin size={19} color={color.muted} />
          <View style={{ flex: 1, gap: 4 }}>
            <T weight="medium">Delivery address</T>
            <T style={{ fontSize: 13, lineHeight: 19, color: color.muted }}>
              {order.address}
            </T>
          </View>
        </View>

        {/* Convert the stored payment method into a user-friendly label. */}
        <View
          style={{
            flex: tablet ? 1 : undefined,
            flexDirection: "row",
            gap: 10,
            minWidth: 0,
          }}
        >
          <CreditCard size={19} color={color.muted} />
          <View style={{ flex: 1, gap: 4 }}>
            <T weight="medium">Payment method</T>
            <T style={{ fontSize: 13, lineHeight: 19, color: color.muted }}>
              {paymentLabel(order.payment)}
            </T>
          </View>
        </View>
      </View>
    </View>
  );
}

// Reusable pricing row that maintains consistent formatting
// across the receipt breakdown and grand total.
function ReceiptAmount({
  label,
  cents,
  total = false,
}: {
  label: string;
  cents: number;
  total?: boolean;
}) {
  return (
    <View style={[s.row, { justifyContent: "space-between" }]}>
      {/* Apply stronger visual emphasis to the grand total. */}
      <T
        weight={total ? "semi" : "regular"}
        style={{ color: total ? color.ink : color.muted, flexShrink: 1 }}
      >
        {label}
      </T>
      <T
        weight={total ? "bold" : "medium"}
        style={{ fontSize: total ? 23 : 14 }}
      >
        {money(cents)}
      </T>
    </View>
  );
}
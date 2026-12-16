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

// A flat receipt uses the exact items, prices and delivery details returned by the API.
export function OrderReceipt({ order }: { order: Order }) {
  const { tablet } = useLayout();
  return (
    <View style={{ gap: tablet ? 14 : 10 }} testID="confirmation-receipt">
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <T
          accessibilityRole="header"
          weight="display"
          style={{ fontSize: 27, letterSpacing: 0.5, flexShrink: 1 }}
        >
          Order summary
        </T>
        <OrderStatus status={order.status} compact onCanvas />
      </View>
      <View style={s.line} />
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
      <View style={{ gap: tablet ? 9 : 7 }}>
        <ReceiptAmount label="Subtotal" cents={order.subtotal} />
        <ReceiptAmount label="Delivery fee" cents={order.deliveryFee} />
        <View style={s.line} />
        <ReceiptAmount label="Grand total" cents={order.total} total />
      </View>
      <View style={s.line} />
      <View
        style={{
          flexDirection: tablet ? "row" : "column",
          gap: tablet ? 18 : 12,
        }}
      >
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
            <T weight="display" style={{ fontSize: 20 }}>Delivery address</T>
            <T style={{ fontSize: 13, lineHeight: 19, color: color.muted }}>
              {order.address}
            </T>
          </View>
        </View>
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
            <T weight="display" style={{ fontSize: 20 }}>Payment method</T>
            <T style={{ fontSize: 13, lineHeight: 19, color: color.muted }}>
              {paymentLabel(order.payment)}
            </T>
          </View>
        </View>
      </View>
    </View>
  );
}

// Share amount-row presentation between the receipt breakdown and grand total.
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

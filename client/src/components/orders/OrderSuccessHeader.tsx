import { Check } from "lucide-react-native";
import { View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { T } from "../common/Typography";

// Display a success confirmation for a server-confirmed order,
// including its reference, timestamp, and payment-specific message.
export function OrderSuccessHeader({ order }: { order: Order }) {
  const { wide } = useLayout();

  // Generate a shortened, customer-friendly order reference.
  const reference = "#" + order.id.slice(0, 8).toUpperCase();

  return (
    <View
      style={{ alignItems: "center", gap: wide ? 10 : 7 }}
      testID="order-success-header"
    >
      {/* Display a responsive success indicator using the theme's success colour. */}
      <View
        accessibilityLabel="Order successfully placed"
        style={{
          width: wide ? 82 : 60,
          height: wide ? 82 : 60,
          borderRadius: 50,
          backgroundColor: "#E1EBE0",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 2,
        }}
      >
        <View
          style={{
            width: wide ? 56 : 43,
            height: wide ? 56 : 43,
            borderRadius: 30,
            borderWidth: 2,
            borderColor: color.green,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Check size={wide ? 29 : 24} color={color.green} strokeWidth={2.7} />
        </View>
      </View>

      <T
        accessibilityRole="header"
        weight="bold"
        style={{
          fontSize: wide ? 36 : 28,
          letterSpacing: -1.2,
          textAlign: "center",
        }}
      >
        Order successful!
      </T>

      {/* Distinguish simulated payments from actual customer orders
          to avoid misleading users about charges or deliveries. */}
      <T style={{ textAlign: "center", color: color.muted, lineHeight: 21 }}>
        {["test-card", "paystack-test"].includes(order.payment.mode)
          ? "Test order complete. No money was charged and no delivery will take place."
          : "Your order is in. Thank you for feasting with us."}
      </T>

      {/* Arrange order metadata responsively according to the screen size. */}
      <View
        style={{
          flexDirection: wide ? "column" : "row",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          gap: wide ? 3 : 7,
        }}
      >
        <T weight="semi" style={{ color: color.green }}>
          Order {reference}
        </T>

        {/* Format the order timestamp using the South African locale. */}
        <T style={{ color: color.muted, fontSize: 12 }}>
          {new Date(order.created).toLocaleString("en-ZA")}
        </T>
      </View>
    </View>
  );
}
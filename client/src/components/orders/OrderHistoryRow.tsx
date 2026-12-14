import { ChevronDown, ChevronUp } from "lucide-react-native";
import { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { money } from "../../utils/pricing";
import { T } from "../common/Typography";
import { OrderDetails } from "./OrderDetails";
import { OrderStatus } from "./OrderStatus";

// Expandable order history row that displays a compact summary
// and reveals the historical receipt when requested.
export function OrderHistoryRow({
  order,
  expanded,
  onToggle,
  children,
}: {
  order: Order;
  expanded: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  // Format the order reference, date, and total meal quantity.
  const reference = "#" + order.id.slice(0, 8).toUpperCase();
  const date = new Date(order.created);
  const mealCount = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  const meals = mealCount + (mealCount === 1 ? " meal" : " meals");

  // Update the chevron direction based on the accordion state.
  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <View
      testID="order-history-row"
      style={{ borderBottomWidth: 1, borderColor: color.border }}
    >
      {/* Accessible accordion trigger with dynamic labels and expansion state. */}
      <Pressable
        testID="order-history-toggle"
        accessibilityRole="button"
        accessibilityLabel={
          "Order " + reference + ", " + order.status + ", " + money(order.total)
        }
        accessibilityHint={
          expanded ? "Collapse order details" : "Expand order details"
        }
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        onPress={onToggle}
        style={({ pressed }) => ({
          minHeight: 76,
          paddingVertical: 14,
          paddingHorizontal: 4,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        {/* Display the order reference, localised date, and meal count. */}
        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
          <T weight="semi" style={{ fontSize: 16 }}>
            {reference}
          </T>
          <T style={{ color: color.muted, fontSize: 12 }}>
            {date.toLocaleDateString("en-ZA")} · {meals}
          </T>
        </View>

        {/* Keep the order total and status visible even when collapsed. */}
        <View style={{ alignItems: "flex-end", gap: 5, flexShrink: 0 }}>
          <T weight="semi" style={{ fontSize: 15 }}>
            {money(order.total)}
          </T>
          <OrderStatus status={order.status} compact />
        </View>
        <Chevron size={19} color={color.muted} />
      </Pressable>

      {/* Render the detailed receipt only when the accordion is expanded. */}
      {expanded && (
        <View
          testID="order-history-details"
          style={{ paddingHorizontal: 4, paddingBottom: 18, gap: 16 }}
        >
          <T style={{ fontSize: 12, color: color.muted }}>
            Ordered {date.toLocaleString("en-ZA")}
          </T>

          {/* Avoid duplicating the total already displayed in the summary. */}
          <OrderDetails order={order} showTotal={false} />

          {/* Support additional order-specific content and actions. */}
          {children}
        </View>
      )}
    </View>
  );
}
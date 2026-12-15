import { ChevronDown, ChevronUp } from "lucide-react-native";
import { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { money } from "../../utils/pricing";
import { T } from "../common/Typography";
import { OrderDetails } from "./OrderDetails";
import { OrderStatus } from "./OrderStatus";

// Compact accordion summary: reveal the historical receipt only on request.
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
  // Format a short order reference for the collapsed history row.
  const reference = "#" + order.id.slice(0, 8).toUpperCase();
  const date = new Date(order.created);
  // Combine line quantities to show the actual number of purchased meals.
  const mealCount = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  const meals = mealCount + (mealCount === 1 ? " meal" : " meals");
  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <View
      testID="order-history-row"
      style={{ borderBottomWidth: 1, borderColor: color.border }}
    >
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
        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
          <T weight="semi" style={{ fontSize: 16 }}>
            {reference}
          </T>
          <T style={{ color: color.muted, fontSize: 12 }}>
            {date.toLocaleDateString("en-ZA")} · {meals}
          </T>
        </View>
        <View style={{ alignItems: "flex-end", gap: 5, flexShrink: 0 }}>
          <T weight="semi" style={{ fontSize: 15 }}>
            {money(order.total)}
          </T>
          <OrderStatus status={order.status} compact />
        </View>
        <Chevron size={19} color={color.muted} />
      </Pressable>
      {expanded && (
        <View
          testID="order-history-details"
          style={{ paddingHorizontal: 4, paddingBottom: 18, gap: 16 }}
        >
          <T style={{ fontSize: 12, color: color.muted }}>
            Ordered {date.toLocaleString("en-ZA")}
          </T>
          <OrderDetails order={order} showTotal={false} />
          {children}
        </View>
      )}
    </View>
  );
}

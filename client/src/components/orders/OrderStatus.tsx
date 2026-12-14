import { View } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "../common/Typography";

// Reusable order status badge for receipts and order history,
// ensuring consistent status presentation across the application.
export function OrderStatus({
  status,
  compact = false,
  onCanvas = false,
}: {
  status: string;
  compact?: boolean;
  onCanvas?: boolean;
}) {
  return (
    <View
      style={{
        // Highlight delivered orders in green and adapt other
        // status backgrounds to the surrounding surface.
        backgroundColor:
          status === "Delivered"
            ? "#E4F3E8"
            : onCanvas
              ? "#E8E5DE"
              : color.canvas,

        // Adjust badge spacing when used in compact layouts.
        paddingHorizontal: compact ? 8 : 10,
        paddingVertical: compact ? 4 : 7,
        borderRadius: 20,
      }}
    >
      {/* Maintain consistent typography with adaptive text sizing. */}
      <T weight="medium" style={{ fontSize: compact ? 11 : 12 }}>
        {status}
      </T>
    </View>
  );
}
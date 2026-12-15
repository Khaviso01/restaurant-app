import { View } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "../common/Typography";

// Use the same status badge in the receipt and the order history.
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
        backgroundColor:
          status === "Delivered"
            ? "#E4F3E8"
            : onCanvas
              ? "#E8E5DE"
              : color.canvas,
        paddingHorizontal: compact ? 8 : 10,
        paddingVertical: compact ? 4 : 7,
        borderRadius: 20,
      }}
    >
      <T weight="medium" style={{ fontSize: compact ? 11 : 12 }}>
        {status}
      </T>
    </View>
  );
}

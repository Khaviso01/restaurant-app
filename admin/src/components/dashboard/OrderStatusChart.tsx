import { View } from "react-native";
import { states } from "../../constants/orderStatuses";
import { useLayout } from "../../hooks/useLayout";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { CardBox } from "../common/Card";
import { Heading } from "../common/Heading";
import { T } from "../common/Typography";

// Visualise order distribution across the available fulfilment statuses.
export function OrderStatusChart({ orders }: { orders: Order[] }) {
  const { wide } = useLayout();

  return (
    <CardBox style={{ flex: wide ? 1 : undefined }}>
      <Heading
        title="Order status"
        subtitle={orders.length + " total orders"}
      />

      {states.map((st) => {
        // Calculate the number of orders matching the current status.
        const n = orders.filter((o) => o.status === st).length;

        return (
          <View key={st} style={{ gap: 6 }}>
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <T>{st}</T>
              <T weight="medium">{n}</T>
            </View>

            {/* Background track for the proportional status bar. */}
            <View
              style={{
                backgroundColor: color.canvas,
                height: 7,
                borderRadius: 5,
                overflow: "hidden",
              }}
            >
              {/* Calculate the percentage safely and highlight delivered orders. */}
              <View
                style={{
                  width: ((orders.length ? (n / orders.length) * 100 : 0) +
                    "%") as `${number}%`,
                  height: 7,
                  backgroundColor: st === "Delivered" ? color.green : color.ink,
                  borderRadius: 5,
                }}
              />
            </View>
          </View>
        );
      })}
    </CardBox>
  );
}
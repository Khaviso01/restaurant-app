import { View } from "react-native";
import { states } from "../../constants/orderStatuses";
import { useLayout } from "../../hooks/useLayout";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { CardBox } from "../common/Card";
import { Heading } from "../common/Heading";
import { T } from "../common/Typography";

// Show the count and proportional bar for each order status.
export function OrderStatusChart({ orders }: { orders: Order[] }) {
  const { wide } = useLayout();
  return (
    <CardBox style={{ flex: wide ? 1 : undefined }}>
      <Heading
        title="Order status"
        subtitle={orders.length + " total orders"}
      />
      {states.map((st) => {
        const n = orders.filter((o) => o.status === st).length;
        return (
          <View key={st} style={{ gap: 6 }}>
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <T>{st}</T>
              <T weight="medium">{n}</T>
            </View>
            <View
              style={{
                backgroundColor: color.canvas,
                height: 7,
                borderRadius: 5,
                overflow: "hidden",
              }}
            >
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

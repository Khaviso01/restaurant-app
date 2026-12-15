import { View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { money } from "../../utils/pricing";
import { CardBox } from "../common/Card";
import { Heading } from "../common/Heading";
import { Link } from "../common/Link";
import { T } from "../common/Typography";

// Present the four newest orders with a direct navigation action.
export function RecentOrders({
  orders,
  openOrders,
}: {
  orders: Order[];
  openOrders: () => void;
}) {
  return (
    <CardBox>
      <Heading
        title="Recent orders"
        action={<Link label="View all orders" onPress={openOrders} />}
      />
      {orders.length ? (
        orders.slice(0, 4).map((o) => (
          <View key={o.id} style={{ gap: 9 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <View>
                <T weight="semi">#{o.id.slice(0, 8).toUpperCase()}</T>
                <T style={s.muted}>{o.customerName}</T>
              </View>
              <T>{money(o.total)}</T>
              <T style={{ color: color.muted }}>{o.status}</T>
            </View>
            <View style={s.line} />
          </View>
        ))
      ) : (
        <T style={s.muted}>No orders have been placed yet.</T>
      )}
    </CardBox>
  );
}

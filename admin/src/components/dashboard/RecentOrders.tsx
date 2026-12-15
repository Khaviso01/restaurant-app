import { View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { money } from "../../utils/pricing";
import { CardBox } from "../common/Card";
import { Heading } from "../common/Heading";
import { Link } from "../common/Link";
import { T } from "../common/Typography";

// Display a summary of recent customer orders with direct
// navigation to the complete order management screen.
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

      {/* Limit the dashboard preview to the first four orders. */}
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
              {/* Display a shortened order reference and customer name. */}
              <View>
                <T weight="semi">#{o.id.slice(0, 8).toUpperCase()}</T>
                <T style={s.muted}>{o.customerName}</T>
              </View>

              {/* Present the formatted order total and current fulfilment status. */}
              <T>{money(o.total)}</T>
              <T style={{ color: color.muted }}>{o.status}</T>
            </View>

            <View style={s.line} />
          </View>
        ))
      ) : (
        // Display fallback feedback when no customer orders exist.
        <T style={s.muted}>No orders have been placed yet.</T>
      )}
    </CardBox>
  );
}
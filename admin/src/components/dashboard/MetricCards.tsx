import { BarChart3, CreditCard, ShoppingBag, Users } from "lucide-react-native";
import { View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Order } from "../../types/models";
import { money } from "../../utils/pricing";
import { CardBox } from "../common/Card";
import { T } from "../common/Typography";

// Use delivered order values for revenue and the average order total.
export function MetricCards({
  orders,
  delivered,
  revenue,
}: {
  orders: Order[];
  delivered: Order[];
  revenue: number;
}) {
  const { wide } = useLayout();
  // Build metric descriptors from delivered totals and the overall order count.
  const stats = [
    { label: "Revenue", value: money(revenue), Icon: CreditCard },
    { label: "Total orders", value: String(orders.length), Icon: ShoppingBag },
    {
      label: "Average delivered order",
      value: money(
        delivered.length ? Math.round(revenue / delivered.length) : 0,
      ),
      Icon: BarChart3,
    },
    {
      label: "Active customers",
      value: String(new Set(orders.map((o) => o.customerId)).size),
      Icon: Users,
    },
  ];
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {stats.map(({ label, value, Icon }) => (
        <CardBox
          key={label}
          style={{
            width: wide ? "23%" : "47%",
            flexGrow: 1,
            padding: 16,
          }}
        >
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <T style={{ fontSize: 12, color: color.muted, flex: 1 }}>{label}</T>
            <Icon size={18} color={color.muted} />
          </View>
          <T
            testID={label === "Revenue" ? "revenue-total" : undefined}
            weight="semi"
            style={{ fontSize: wide ? 27 : 21, letterSpacing: -1.1 }}
          >
            {value}
          </T>
        </CardBox>
      ))}
    </View>
  );
}

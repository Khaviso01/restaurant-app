import { View } from "react-native";
import { Heading } from "../components/common/Heading";
import { T } from "../components/common/Typography";
import { MetricCards } from "../components/dashboard/MetricCards";
import { OrderStatusChart } from "../components/dashboard/OrderStatusChart";
import { PopularMeals } from "../components/dashboard/PopularMeals";
import { RecentOrders } from "../components/dashboard/RecentOrders";
import { RevenueChart } from "../components/dashboard/RevenueChart";
import { useLayout } from "../hooks/useLayout";
import { s } from "../theme/styles";
import { Food, Order } from "../types/models";
import { calculateAnalytics } from "../utils/analytics";

// Compose the dashboard from independent metric and chart components.
export function Analytics({
  orders,
  foods,
  overview,
  openOrders,
}: {
  orders: Order[];
  foods: Food[];
  overview: boolean;
  openOrders: () => void;
}) {
  const { wide } = useLayout();
  // Calculate summary metrics once from the current order list before passing them to charts.
  const { delivered, revenue, daily, best } =
    calculateAnalytics(orders);
  return (
    <>
      <Heading
        title={overview ? "Restaurant overview" : "Sales analytics"}
        subtitle="Track your restaurant's order activity and revenue from delivered orders."
      />
      <MetricCards
        orders={orders}
        delivered={delivered}
        revenue={revenue}
      />
      <View style={{ flexDirection: wide ? "row" : "column", gap: 15 }}>
        <RevenueChart daily={daily} />
        <OrderStatusChart orders={orders} />
      </View>
      <PopularMeals best={best} />
      {overview && <RecentOrders orders={orders} openOrders={openOrders} />}
      <T style={s.muted}>
        {foods.filter((f) => f.available).length} active menu items ·{" "}
        {foods.length} items in the catalogue
      </T>
    </>
  );
}

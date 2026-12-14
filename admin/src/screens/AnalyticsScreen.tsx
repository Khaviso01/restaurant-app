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

// Compose the restaurant analytics dashboard using reusable
// performance metrics, charts, and order management components.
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

  // Calculate order performance, revenue trends, and popular meals.
  const { delivered, revenue, daily, best } =
    calculateAnalytics(orders);

  return (
    <>
      {/* Adapt the dashboard heading to the selected view. */}
      <Heading
        title={overview ? "Restaurant overview" : "Sales analytics"}
        subtitle="Track your restaurant's order activity and revenue from delivered orders."
      />

      {/* Display key restaurant performance indicators. */}
      <MetricCards
        orders={orders}
        delivered={delivered}
        revenue={revenue}
      />

      {/* Arrange charts horizontally on wide screens and vertically on mobile. */}
      <View style={{ flexDirection: wide ? "row" : "column", gap: 15 }}>
        <RevenueChart daily={daily} />
        <OrderStatusChart orders={orders} />
      </View>

      <PopularMeals best={best} />

      {/* Display recent orders exclusively on the restaurant overview. */}
      {overview && <RecentOrders orders={orders} openOrders={openOrders} />}

      {/* Summarise available menu items against the complete catalogue. */}
      <T style={s.muted}>
        {foods.filter((f) => f.available).length} active menu items ·{" "}
        {foods.length} items in the catalogue
      </T>
    </>
  );
}
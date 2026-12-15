import { ArrowRight } from "lucide-react-native";
import { View } from "react-native";
import { Button } from "../components/common/Button";
import { Link } from "../components/common/Link";
import { OrderReceipt } from "../components/orders/OrderReceipt";
import { OrderSuccessHeader } from "../components/orders/OrderSuccessHeader";
import { useLayout } from "../hooks/useLayout";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { Order } from "../types/models";
import { Navigate } from "../types/navigation";

// Keep the success screen on the app canvas without an enclosing card or nested receipt.
export function OrderConfirmation({
  confirmed,
  go,
  menu,
}: {
  confirmed: Order;
  go: Navigate;
  menu: () => void;
}) {
  // Derive receipt spacing and content width from the current screen size.
  const { wide, width } = useLayout();
  return (
    <View
      testID="order-confirmation"
      style={[
        s.container,
        s.section,
        {
          maxWidth: 620,
          flexGrow: 1,
          gap: wide ? 28 : 17,
          backgroundColor: color.canvas,
          paddingHorizontal: width < 360 ? 16 : 24,
          paddingTop: wide ? 35 : 20,
          paddingBottom: wide ? 24 : 12,
        },
      ]}
    >
      <OrderSuccessHeader order={confirmed} />
      <OrderReceipt order={confirmed} />
      <View style={{ gap: 5, paddingTop: 3 }}>
        <Button
          label="View my orders"
          onPress={() => go("orders")}
          icon={<ArrowRight size={17} color="#fff" />}
          style={{ minHeight: 50 }}
        />
        <View style={{ alignItems: "center" }}>
          <Link label="Back to menu" onPress={() => menu()} />
        </View>
      </View>
    </View>
  );
}

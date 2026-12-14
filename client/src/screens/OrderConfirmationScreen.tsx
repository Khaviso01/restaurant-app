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

// Order confirmation screen displaying successful order details,
// receipt information, and post-purchase navigation.
export function OrderConfirmation({
  confirmed,
  go,
  menu,
}: {
  confirmed: Order;
  go: Navigate;
  menu: () => void;
}) {
  // Use screen dimensions to adjust spacing and padding responsively.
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
      {/* Display the successful order confirmation and receipt
          directly on the application canvas without nested cards. */}
      <OrderSuccessHeader order={confirmed} />
      <OrderReceipt order={confirmed} />

      {/* Allow customers to review their orders or return to the menu. */}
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
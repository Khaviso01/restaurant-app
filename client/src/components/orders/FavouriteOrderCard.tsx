import { ShoppingBag } from "lucide-react-native";
import { View } from "react-native";
import { Order } from "../../types/models";
import { color } from "../../theme/tokens";
import { s } from "../../theme/styles";
import { money } from "../../utils/pricing";
import { CardBox } from "../common/Card";
import { Button } from "../common/Button";
import { T } from "../common/Typography";
import { ImageFood } from "../food/FoodImage";
import { FavouriteButton } from "./FavouriteButton";

// Show the saved meal combination, not old delivery or payment information.
export function FavouriteOrderCard({
  order,
  busy,
  onRemove,
  onReorder,
}: {
  order: Order;
  busy: boolean;
  onRemove: () => void;
  onReorder: () => void;
}) {
  const mealCount = order.lines.reduce(
    (total, line) => total + line.quantity,
    0,
  );
  return (
    <CardBox style={{ gap: 14 }}>
      <View
        style={[s.row, { justifyContent: "space-between", flexWrap: "wrap" }]}
      >
        <View style={{ gap: 4 }}>
          <T weight="semi" style={{ fontSize: 17 }}>
            Order #{order.id.slice(0, 8).toUpperCase()}
          </T>
          <T style={{ color: color.muted, fontSize: 12 }}>
            Ordered {new Date(order.created).toLocaleDateString("en-ZA")}
          </T>
        </View>
        <T style={{ fontSize: 12, color: color.muted }}>
          {mealCount} {mealCount === 1 ? "meal" : "meals"}
        </T>
      </View>
      {order.lines.map((line, i) => (
        <View
          key={i}
          style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
        >
          <ImageFood
            food={line.image}
            style={{ width: 64, height: 64, aspectRatio: 1, flexShrink: 0 }}
          />
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <T weight="medium">
              {line.quantity} × {line.name}
            </T>
            <T style={{ fontSize: 12, color: color.muted }}>
              {line.options.map((option) => option.name).join(" · ") ||
                "Original preparation"}
            </T>
          </View>
        </View>
      ))}
      <View style={s.line} />
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <T style={{ color: color.muted, fontSize: 12 }}>Previous order total</T>
        <T weight="semi">{money(order.total)}</T>
      </View>
      <Button
        label="Order again"
        icon={<ShoppingBag size={17} color="#fff" />}
        disabled={busy}
        onPress={onReorder}
      />
      <FavouriteButton saved disabled={busy} onPress={onRemove} />
    </CardBox>
  );
}

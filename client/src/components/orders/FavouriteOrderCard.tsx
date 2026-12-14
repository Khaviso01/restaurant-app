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

// Display saved meal combinations with their customisations and previous total.
// Exclude historical delivery and payment information.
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
  // Calculate the total meal quantity across all order items.
  const mealCount = order.lines.reduce(
    (total, line) => total + line.quantity,
    0,
  );

  return (
    <CardBox style={{ gap: 14 }}>
      {/* Display the order reference, original date, and total meal count. */}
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

      {/* Render each saved meal with its image, quantity, and customisations. */}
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

            {/* Use the original preparation label when no modifiers exist. */}
            <T style={{ fontSize: 12, color: color.muted }}>
              {line.options.map((option) => option.name).join(" · ") ||
                "Original preparation"}
            </T>
          </View>
        </View>
      ))}

      <View style={s.line} />

      {/* Display the historical order total rather than current menu pricing. */}
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <T style={{ color: color.muted, fontSize: 12 }}>Previous order total</T>
        <T weight="semi">{money(order.total)}</T>
      </View>

      {/* Allow customers to reorder or remove saved meals.
          Disable both actions while an operation is in progress. */}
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
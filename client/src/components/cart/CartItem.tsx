import { Pencil, Trash2 } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { CartLine } from "../../types/models";
import { lineTotal, money } from "../../utils/pricing";
import { CardBox } from "../common/Card";
import { Stepper } from "../common/QuantityStepper";
import { T } from "../common/Typography";
import { ImageFood } from "../food/FoodImage";

// Reusable cart item displaying a customised meal and its controls.
// The parent component handles Redux state updates through callbacks.
export function CartItem({
  l,
  onQuantity,
  onEdit,
  onRemove,
}: {
  l: CartLine;
  onQuantity: (quantity: number) => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <CardBox>
      <View
        style={{
          flexDirection: "row",
          gap: 12,
          alignItems: "flex-start",
        }}
      >
        <ImageFood
          food={l.food.image}
          style={{ width: 100, height: 100, aspectRatio: 1 }}
        />

        <View style={{ flex: 1, gap: 6 }}>
          <T weight="semi" style={{ fontSize: 18 }}>
            {l.food.name}
          </T>

          {/* Extract selected modifier names across all option groups. */}
          <T style={{ color: color.muted, fontSize: 12 }}>
            {l.food.groups
              .flatMap((g) =>
                g.options
                  .filter((o) => l.selections[g.id]?.includes(o.id))
                  .map((o) => o.name),
              )
              .join(" · ") || "No extras"}
          </T>

          {/* Display the calculated total, including modifiers and quantity. */}
          <T weight="semi">{money(lineTotal(l))}</T>

          {/* Allow item controls to wrap naturally on smaller screens. */}
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Stepper
              value={l.quantity}
              onChange={(quantity) => onQuantity(quantity)}
            />
            
            {/* Open the existing meal customisation for editing. */}
            <Pressable
              accessibilityLabel={"Edit " + l.food.name}
              onPress={() => onEdit()}
              style={s.row}
            >
              <Pencil size={16} color={color.ink} />
              <T>Edit</T>
            </Pressable>

            {/* Request item removal through the parent callback. */}
            <Pressable
              accessibilityLabel={"Remove " + l.food.name}
              onPress={() => onRemove()}
            >
              <Trash2 size={18} color={color.red} />
            </Pressable>
          </View>
        </View>
      </View>
    </CardBox>
  );
}
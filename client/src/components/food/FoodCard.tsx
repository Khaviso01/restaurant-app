import { Plus } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Food } from "../../types/models";
import { money, unitPrice } from "../../utils/pricing";
import { defaultSelections } from "../../utils/selections";
import { T } from "../common/Typography";
import { ImageFood } from "./FoodImage";

// Separate details and quick-add buttons: no nested interactive controls.
export function FoodCard({
  food,
  width,
  onPress,
  onAdd,
}: {
  food: Food;
  width: number;
  onPress: () => void;
  onAdd: () => void;
}) {
  // Adjust text and controls to fit smaller grid columns.
  const compact = width < 200;
  const titleLines = width >= 250 ? 1 : 2;
  // Keep the photo square regardless of the original asset dimensions.
  const photoSize = Math.max(1, width - 16);
  // Display the price of the default valid meal configuration.
  const price = unitPrice(food, defaultSelections(food));
  return (
    <View
      style={[
        s.foodCard,
        { width, flex: undefined, flexGrow: 0, flexShrink: 0 },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"View " + food.name}
        onPress={onPress}
        style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
      >
        <ImageFood
          food={food.image}
          style={{
            width: photoSize,
            height: photoSize,
            aspectRatio: undefined,
            flexShrink: 0,
          }}
        />
        <View style={{ gap: 6, padding: compact ? 5 : 10, paddingBottom: 0 }}>
          <T
            weight="display"
            numberOfLines={titleLines}
            style={{
              fontSize: compact ? 18 : 21,
              lineHeight: compact ? 22 : 25,
              height: (compact ? 22 : 25) * titleLines,
              letterSpacing: 0.25,
            }}
          >
            {food.name}
          </T>
          <T
            style={{
              fontSize: 12,
              color: color.muted,
              lineHeight: 17,
              height: 34,
            }}
            numberOfLines={2}
          >
            {food.description}
          </T>
        </View>
      </Pressable>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 4,
          padding: compact ? 5 : 10,
          paddingTop: 6,
        }}
      >
        <T weight="semi" style={{ fontSize: compact ? 13 : 15 }}>
          {money(price)}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Add " + food.name + " to cart"}
          accessibilityHint="Adds the standard meal without opening customisation"
          onPress={onAdd}
          disabled={!food.available}
          style={({ pressed }) => ({
            backgroundColor: color.ink,
            borderRadius: 20,
            paddingHorizontal: compact ? 8 : 12,
            minHeight: 36,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            opacity: pressed ? 0.65 : food.available ? 1 : 0.5,
          })}
        >
          <Plus size={14} color="white" />
          <T style={{ color: "white", fontSize: 11 }}>Add</T>
        </Pressable>
      </View>
    </View>
  );
}

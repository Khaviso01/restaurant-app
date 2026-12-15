import { useState } from "react";
import { View } from "react-native";
import { useQuickAdd } from "../../hooks/useQuickAdd";
import { useLayout } from "../../hooks/useLayout";
import { Food } from "../../types/models";
import { FoodCard } from "./FoodCard";

// Measure the actual grid, not the viewport, so each image has a bounded size.
export function FoodGrid({
  items,
  showFood,
}: {
  items: Food[];
  showFood: (food: Food) => void;
}) {
  const { width, columns } = useLayout();
  const quickAdd = useQuickAdd();
  // Store the measured container width when layout becomes available.
  const [measured, setMeasured] = useState(0);
  const gap = 12;
  // Use the viewport estimate until the real grid measurement is reported.
  const available = measured || Math.min(width - 48, 1200);
  // Subtract gaps from the available width before sizing the responsive columns.
  const cardWidth = Math.max(
    1,
    Math.floor((available - gap * (columns - 1)) / columns),
  );

  return (
    <View
      onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap,
        alignItems: "flex-start",
      }}
    >
      {items.map((food) => (
        <FoodCard
          key={food.id}
          food={food}
          width={cardWidth}
          onPress={() => showFood(food)}
          onAdd={() => quickAdd(food)}
        />
      ))}
    </View>
  );
}

import { useState } from "react";
import { View } from "react-native";
import { useQuickAdd } from "../../hooks/useQuickAdd";
import { useLayout } from "../../hooks/useLayout";
import { Food } from "../../types/models";
import { FoodCard } from "./FoodCard";

// Render a responsive grid of food cards.
// Measure the actual grid container instead of relying solely on
// the viewport width to ensure each food card has a bounded size.
export function FoodGrid({
  items,
  showFood,
}: {
  items: Food[]; // Array of food items to display in the grid.
  showFood: (food: Food) => void; // Callback for opening food details.
}) {
  // Retrieve the screen width and responsive number of grid columns.
  const { width, columns } = useLayout();

  // Initialize the quick-add functionality for adding items to the cart.
  const quickAdd = useQuickAdd();

  // Store the actual measured width of the grid container.
  // Initially set to zero until the layout measurement is available.
  const [measured, setMeasured] = useState(0);

  // Define the horizontal and vertical spacing between food cards.
  const gap = 12;

  // Use the measured container width when available.
  // Otherwise, estimate the available width by subtracting 48 pixels
  // from the screen width and limiting the maximum to 1200 pixels.
  const available = measured || Math.min(width - 48, 1200);

  // Calculate the width of each food card based on the available
  // container space, number of columns, and gaps between cards.
  const cardWidth = Math.max(
    // Ensure the card width never becomes zero or negative.
    1,

    // Subtract the total spacing between columns, divide the remaining
    // width equally, and round down to prevent layout overflow.
    Math.floor((available - gap * (columns - 1)) / columns),
  );

  return (
    // Main container responsible for displaying the food grid.
    <View
      // Measure the actual container width whenever its layout changes
      // and update the state to recalculate the food card dimensions.
      onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
      style={{
        // Arrange food cards horizontally within each row.
        flexDirection: "row",

        // Allow cards to wrap onto a new row when space is insufficient.
        flexWrap: "wrap",

        // Apply consistent spacing between food cards.
        gap,

        // Align cards at the beginning of the cross axis
        // without stretching them vertically.
        alignItems: "flex-start",
      }}
    >
      {/* Iterate through the food items and render a card for each item. */}
      {items.map((food) => (
        <FoodCard
          // Provide a unique identifier for efficient React list rendering.
          key={food.id}

          // Pass the current food item's data to the FoodCard component.
          food={food}

          // Apply the calculated responsive width to the food card.
          width={cardWidth}

          // Open the selected food item's details when the card is pressed.
          onPress={() => showFood(food)}

          // Quickly add the selected food item to the shopping cart.
          onAdd={() => quickAdd(food)}
        />
      ))}
    </View>
  );
}
import { Plus } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Food } from "../../types/models";
import { money, unitPrice } from "../../utils/pricing";
import { defaultSelections } from "../../utils/selections";
import { T } from "../common/Typography";
import { ImageFood } from "./FoodImage";

// Render an individual food card containing an image, name,
// description, price, and quick-add button.
// Keep the food details and quick-add buttons separate to avoid
// nested interactive controls and conflicting touch events.
export function FoodCard({
  food,
  width,
  onPress,
  onAdd,
}: {
  food: Food;          // Food item containing product information.
  width: number;      // Calculated width of the food card.
  onPress: () => void; // Callback for opening food details.
  onAdd: () => void;   // Callback for adding the food item to the cart.
}) {
  // Enable compact styling for cards narrower than 200 layout units.
  const compact = width < 200;

  // Allow one line for food names on wider cards
  // and two lines on narrower cards.
  const titleLines = width >= 250 ? 1 : 2;

  // Calculate the image dimensions while accounting for card spacing.
  // Ensure the image size never becomes zero or negative.
  const photoSize = Math.max(1, width - 16);

  // Calculate the food item's price using its default meal selections.
  const price = unitPrice(food, defaultSelections(food));

  return (
    // Main container for the individual food card.
    <View
      style={[
        // Apply the shared food card styles.
        s.foodCard,

        // Override flexible sizing to maintain the calculated card width
        // and prevent the card from growing or shrinking within the grid.
        { width, flex: undefined, flexGrow: 0, flexShrink: 0 },
      ]}
    >
      {/* Interactive section for opening the food details screen. */}
      <Pressable
        // Identify the interactive element as a button for accessibility.
        accessibilityRole="button"

        // Provide a descriptive label for screen reader users.
        accessibilityLabel={"View " + food.name}

        // Open the selected food item's details when pressed.
        onPress={onPress}

        // Reduce opacity while pressed to provide visual touch feedback.
        style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
      >
        {/* Display the food item's image using the reusable ImageFood component. */}
        <ImageFood
          food={food.image}
          style={{
            // Maintain equal width and height to create a square image.
            width: photoSize,
            height: photoSize,

            // Override the default aspect ratio to use explicit dimensions.
            aspectRatio: undefined,

            // Prevent the image from shrinking within the card.
            flexShrink: 0,
          }}
        />

        {/* Container for the food name and description. */}
        <View
          style={{
            // Maintain consistent spacing between text elements.
            gap: 6,
            padding: compact ? 5 : 10,
            paddingBottom: 0,
          }}
        >
          {/* Display the food item's name using semi-bold typography. */}
          <T
            weight="semi"

            // Limit the number of title lines based on the card width.
            numberOfLines={titleLines}
            style={{
              // Adjust typography according to the available card space.
              fontSize: compact ? 14 : 16,
              lineHeight: compact ? 18 : 20,

              // Reserve consistent title space to maintain alignment
              // between cards with different food name lengths.
              height: (compact ? 18 : 20) * titleLines,

              // Slightly tighten character spacing for a cleaner appearance.
              letterSpacing: -0.4,
            }}
          >
            {food.name}
          </T>

          {/* Display a short description of the food item. */}
          <T
            style={{
              fontSize: 12,

              // Use a muted text colour to establish visual hierarchy.
              color: color.muted,

              // Maintain readable spacing between description lines.
              lineHeight: 17,

              // Reserve enough vertical space for two lines of text
              // to maintain consistent card alignment.
              height: 34,
            }}

            // Limit the description to two lines to prevent oversized cards.
            numberOfLines={2}
          >
            {food.description}
          </T>
        </View>
      </Pressable>

      {/* Bottom section containing the food price and quick-add button. */}
      <View
        style={{
          // Position the price and add button horizontally.
          flexDirection: "row",

          // Place the price on the left and the add button on the right.
          justifyContent: "space-between",

          // Vertically align the price and button.
          alignItems: "center",

          // Maintain minimum spacing between both elements.
          gap: 4,

          // Adjust padding based on the card size.
          padding: compact ? 5 : 10,
          paddingTop: 6,
        }}
      >
        {/* Display the formatted price using responsive typography. */}
        <T weight="semi" style={{ fontSize: compact ? 13 : 15 }}>
          {money(price)}
        </T>

        {/* Independent quick-add button for adding food directly to the cart. */}
        <Pressable
          // Identify the element as an accessible button.
          accessibilityRole="button"

          // Describe which food item will be added to the cart.
          accessibilityLabel={"Add " + food.name + " to cart"}
          accessibilityHint="Adds the standard meal without opening customisation"
          onPress={onAdd}

          // Prevent users from adding unavailable food items.
          disabled={!food.available}

          style={({ pressed }) => ({
            // Apply the application's shared button background colour.
            backgroundColor: color.ink,

            // Create a rounded, pill-shaped button.
            borderRadius: 20,

            // Reduce horizontal padding on smaller food cards.
            paddingHorizontal: compact ? 8 : 12,

            // Maintain a minimum button height.
            minHeight: 36,

            // Position the plus icon and button label horizontally.
            flexDirection: "row",

            // Centre the button content vertically and horizontally.
            alignItems: "center",
            justifyContent: "center",

            // Add spacing between the plus icon and the text label.
            gap: 4,

            // Provide visual feedback based on the button's current state:
            // 0.65 when pressed, 1 when available, and 0.5 when unavailable.
            opacity: pressed ? 0.65 : food.available ? 1 : 0.5,
          })}
        >
          {/* Display the plus icon to represent adding an item. */}
          <Plus size={14} color="white" />

          {/* Display the quick-add button label. */}
          <T style={{ color: "white", fontSize: 11 }}>Add</T>
        </Pressable>
      </View>
    </View>
  );
}
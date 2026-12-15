import { Image } from "react-native";
import { color } from "../../theme/tokens";
import { picture } from "../../utils/foodImages";

// Reusable food image component with consistent styling and accessibility.
export function ImageFood({ food, style }: { food: string; style?: any }) {
  return (
    <Image
      source={picture(food)}
      accessibilityLabel={food + " food photograph"}
      resizeMode="cover"
      style={[
        // Apply default image dimensions, rounded corners, and background colour.
        {
          width: "100%",
          aspectRatio: 1.15,
          borderRadius: 16,
          backgroundColor: color.canvas,
        },

        // Allow custom styling to override the default image appearance.
        style,
      ]}
    />
  );
}
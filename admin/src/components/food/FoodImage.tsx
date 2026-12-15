import { Image } from "react-native";
import { color } from "../../theme/tokens";
import { picture } from "../../utils/foodImages";

// Display a menu image using the shared asset lookup and a consistent frame.
export function ImageFood({ food, style }: { food: string; style?: any }) {
  return (
    <Image
      source={picture(food)}
      accessibilityLabel={food + " food photograph"}
      resizeMode="cover"
      style={[
        {
          width: "100%",
          aspectRatio: 1.15,
          borderRadius: 16,
          backgroundColor: color.canvas,
        },
        style,
      ]}
    />
  );
}

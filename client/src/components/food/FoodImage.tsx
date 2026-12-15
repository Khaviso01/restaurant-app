import { Image, ImageStyle, StyleProp } from "react-native";
import { color } from "../../theme/tokens";
import { picture } from "../../utils/foodImages";

// Use the transparent burger asset only on the hero; keep the menu photos unchanged.
export function ImageFood({
  food,
  style,
  hero = false,
}: {
  food: string;
  style?: StyleProp<ImageStyle>;
  hero?: boolean;
}) {
  const transparentBurger = hero && food === "burger";
  return (
    <Image
      source={
        transparentBurger
          ? require("../../../assets/hero-burger.png")
          : picture(food)
      }
      accessibilityLabel={food + " food photograph"}
      // Hero photos fit their bounded frame without cropping the food.
      resizeMode={hero ? "contain" : "cover"}
      style={[
        {
          width: "100%",
          aspectRatio: 1.15,
          borderRadius: 16,
          backgroundColor: transparentBurger ? "transparent" : color.canvas,
        },
        style,
      ]}
    />
  );
}

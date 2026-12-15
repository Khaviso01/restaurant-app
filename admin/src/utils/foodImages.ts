import { ImageSourcePropType } from "react-native";

// Resolve menu image identifiers to bundled PNG assets, with remote URL and fallback support.
export const source: Record<string, ImageSourcePropType> = {
  burger: require("../../assets/burger.png"),
  chicken: require("../../assets/chicken.png"),
  pizza: require("../../assets/pizza.png"),
  fries: require("../../assets/fries.png"),
  brownie: require("../../assets/brownie.png"),
  shake: require("../../assets/shake.png"),
};

// Resolve image identifiers consistently for bundled and remote food photos.
export const picture = (name: string) =>
  source[name] || (/https:\/\//.test(name) ? { uri: name } : source.burger);

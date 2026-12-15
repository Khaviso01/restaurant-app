import { ImageSourcePropType } from "react-native";

// Map food identifiers to locally stored PNG assets.
export const source: Record<string, ImageSourcePropType> = {
  burger: require("../../assets/burger.png"),
  chicken: require("../../assets/chicken.png"),
  pizza: require("../../assets/pizza.png"),
  fries: require("../../assets/fries.png"),
  brownie: require("../../assets/brownie.png"),
  shake: require("../../assets/shake.png"),
};

// Return the matching image or a fallback image.
export const picture = (name: string) =>
  source[name] || (/https:\/\//.test(name) ? { uri: name } : source.burger);
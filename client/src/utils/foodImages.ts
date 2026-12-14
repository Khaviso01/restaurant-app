import { ImageSourcePropType } from "react-native";

// Shared food images logic.
export const source: Record<string, ImageSourcePropType> = {
  burger: require("../../assets/burger.webp"),
  chicken: require("../../assets/chicken.webp"),
  pizza: require("../../assets/pizza.webp"),
  fries: require("../../assets/fries.webp"),
  brownie: require("../../assets/brownie.webp"),
  shake: require("../../assets/shake.webp"),
};

export const picture = (name: string) =>
  source[name] || (/https:\/\//.test(name) ? { uri: name } : source.burger);

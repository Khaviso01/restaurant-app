import { ImageSourcePropType } from "react-native";

// Shared food images logic.
export const source: Record<string, ImageSourcePropType> = {
  burger: require("../../assets/burger.png"),
  chicken: require("../../assets/chicken.png"),
  pizza: require("../../assets/pizza.png"),
  fries: require("../../assets/fries.png"),
  brownie: require("../../assets/brownie.png"),
  shake: require("../../assets/shake.png"),
};

export const picture = (name: string) =>
  source[name] || (/https:\/\//.test(name) ? { uri: name } : source.burger);

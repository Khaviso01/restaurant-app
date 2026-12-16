import { ImageSourcePropType } from "react-native";
import { apiBase } from "../services/api";

// Resolve menu image identifiers to bundled PNG assets, with remote URL and fallback support.
export const source: Record<string, ImageSourcePropType> = {
  burger: require("../../assets/burger.png"),
  chicken: require("../../assets/chicken.png"),
  pizza: require("../../assets/pizza.png"),
  fries: require("../../assets/fries.png"),
  brownie: require("../../assets/brownie.png"),
  shake: require("../../assets/shake.png"),
};

// Resolve uploaded image paths against the same backend used for catalogue requests.
export const picture = (name: string): ImageSourcePropType => {
  if (/^\/api\/menu-images\/[a-f0-9]{64}$/.test(name))
    return { uri: apiBase.replace(/\/$/, "") + name };
  return source[name] || (/^https:\/\//i.test(name) ? { uri: name } : source.burger);
};

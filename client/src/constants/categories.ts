import {
  CakeSlice,
  CookingPot,
  CupSoda,
  Drumstick,
  Pizza,
  Sandwich,
} from "lucide-react-native";

// Shared categories logic.
export const categoryIcons: Record<string, typeof Sandwich> = {
  Burgers: Sandwich,
  Grills: Drumstick,
  Pizza,
  Sides: CookingPot,
  Desserts: CakeSlice,
  Drinks: CupSoda,
};

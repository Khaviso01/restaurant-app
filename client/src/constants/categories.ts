import {
  CakeSlice,
  CookingPot,
  CupSoda,
  Drumstick,
  Pizza,
  Sandwich,
} from "lucide-react-native";

// Map menu category names to the icons displayed in the category shortcuts.
export const categoryIcons: Record<string, typeof Sandwich> = {
  Burgers: Sandwich,
  Grills: Drumstick,
  Pizza,
  Sides: CookingPot,
  Desserts: CakeSlice,
  Drinks: CupSoda,
};

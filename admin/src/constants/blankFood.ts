import { Food } from "../types/models";

// Default values for creating a new menu item before the administrator edits it.
export const blankFood: Food = {
  id: "",
  name: "",
  category: "Burgers",
  description: "",
  price: 0,
  image: "burger",
  available: true,
  groups: [],
};

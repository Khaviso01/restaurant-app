import { Food } from "../types/models";

// Shared blank food logic.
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

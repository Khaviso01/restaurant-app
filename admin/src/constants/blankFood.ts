import { Food } from "../types/models";

// Define a reusable default template for creating new menu items.
export const blankFood: Food = {
  id: "",
  name: "",
  category: "Burgers",
  description: "",
  price: 0,
  image: "burger",

  // New food items are available by default.
  available: true,

  // Initialise without modifier groups until configured by the administrator.
  groups: [],
};
// Store prices in cents to avoid floating-point rounding errors.
const group = (id, name, min, max, opts) => ({
  id,
  name,
  min,
  max,
  options: opts.map(([id, name, price = 0]) => ({ id, name, price })),
});

// Required side selection included in the base meal price.
const sides = group("side", "Choose your side", 1, 1, [
  ["fries", "Golden fries"],
  ["salad", "Garden salad"],
  ["pap", "Pap & chakalaka"],
]);

// Optional drink selections with additional charges.
const drinks = group("drink", "Add a drink", 0, 1, [
  ["cola", "Cola", 2500],
  ["juice", "Orange juice", 2800],
  ["shake", "Chocolate shake", 4500],
]);

// Allow customers to customise meals with up to three paid extras.
const extras = group("extra", "Make it yours", 0, 3, [
  ["cheese", "Extra cheese", 1000],
  ["sauce", "Signature sauce", 800],
  ["fries", "Extra fries", 2500],
]);

// Support ingredient removal without additional charges.
const ingredients = group("ingredients", "Leave out ingredients", 0, 3, [
  ["lettuce", "No lettuce"],
  ["onion", "No onion"],
  ["tomato", "No tomato"],
]);

// Define the default categories used to organise and filter the menu.
export const categories = [
  "Burgers",
  "Grills",
  "Pizza",
  "Sides",
  "Desserts",
  "Drinks",
];

// Initial restaurant catalogue with reusable meal customisation groups.
export const seedMenu = [
  [
    "burger",
    "The K Classic",
    "Burgers",
    8900,
    "Flame-grilled beef, melted cheddar, crisp lettuce, tomato and our signature sauce.",
    "burger",
    [sides, drinks, extras, ingredients],
  ],
  [
    "chicken",
    "Flame-grilled Chicken",
    "Grills",
    12900,
    "Tender marinated chicken, grilled to order and served with your choice of side.",
    "chicken",
    [sides, drinks, extras],
  ],
  [
    "pizza",
    "Pepperoni Feast",
    "Pizza",
    11900,
    "Stone-baked pizza with rich tomato sauce, mozzarella and pepperoni.",
    "pizza",
    [drinks, extras],
  ],
  [
    "fries",
    "Golden Loaded Fries",
    "Sides",
    4900,
    "Crispy golden fries, lightly salted, served with our house dipping sauce.",
    "fries",
    [extras],
  ],
  [
    "brownie",
    "Chocolate Brownie",
    "Desserts",
    5900,
    "Warm, rich chocolate brownie with a scoop of vanilla ice cream.",
    "brownie",
    [],
  ],
  [
    "shake",
    "Chocolate Milkshake",
    "Drinks",
    4500,
    "A thick, creamy chocolate shake blended to order.",
    "shake",
    [],
  ],
  [
    "double",
    "Double Stack Burger",
    "Burgers",
    11900,
    "Two juicy beef patties, cheddar, fresh vegetables and house sauce.",
    "burger",
    [sides, drinks, extras, ingredients],
  ],
  [
    "veggie",
    "Garden Burger",
    "Burgers",
    7900,
    "A hearty vegetable patty, crisp greens and our signature dressing.",
    "burger",
    [sides, drinks, extras, ingredients],
  ],

// Convert menu definitions into consistent food objects available by default.
].map(([id, name, category, price, description, image, groups]) => ({
  id,
  name,
  category,
  price,
  description,
  image,
  groups,
  available: true,
}));

// Default restaurant information used during database initialisation.
export const restaurant = {
  name: "Feasts at K",
  tagline: "Real food, made to feast.",
  description:
    "Fresh ingredients, bold flavours and satisfying bites. Made fresh, served with care.",
  address: "Polokwane, South Africa",
  phone: "",
  email: "",
  hours: "Mon – Sun · 10:00 – 21:00",
  deliveryFee: 2500, // Standard R25.00 delivery charge.
};
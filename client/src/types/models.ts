// Interfaces for menu options, catalogue data and order records. Prices use integer cents.
export interface Option {
  id: string;
  name: string;
  price: number;
}
// Group selection limits define how many options may be chosen.
export interface Group {
  id: string;
  name: string;
  min: number;
  max: number;
  options: Option[];
}
// Menu item data shared by browsing, editing and checkout.
export interface Food {
  id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  groups: Group[];
  available: boolean;
}
// Restaurant information and its delivery fee.
export interface Restaurant {
  name: string;
  tagline: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  hours: string;
  deliveryFee: number;
}
// Public account details and role; passwords are never part of this model.
export interface User {
  id: string;
  name: string;
  surname: string;
  email: string;
  phone: string;
  address: string;
  role: "customer" | "admin";
  cardId?: string;
}
// Map modifier group identifiers to the selected option identifiers.
export type Selections = Record<string, string[]>;
// A cart line keeps its own meal configuration and quantity.
export interface CartLine {
  id: string;
  food: Food;
  selections: Selections;
  quantity: number;
}
// Preserve the exact meal name, price and options at the time of purchase.
export interface OrderLine {
  foodId: string;
  name: string;
  image: string;
  quantity: number;
  unitPrice: number;
  total: number;
  options: { group: string; name: string; price: number }[];
}
// Order snapshot with delivery details, fulfilment status and payment metadata.
export interface Order {
  id: string;
  created: string;
  deliveredAt?: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  lines: OrderLine[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: string;
  favourite?: boolean;
  payment: {
    mode: string;
    status: string;
    reference: string;
    paidAt?: string;
    brand?: string;
    last4?: string;
  };
}
// Predefined sandbox card metadata, not real card numbers.
export interface TestCard {
  id: string;
  brand: string;
  last4: string;
  label: string;
}
// Public catalogue response including available payment modes.
export interface Catalog {
  googleAuth?: boolean;
  paystack?: { mode: "test" | "live" };
  menu: Food[];
  restaurant: Restaurant;
  cards?: TestCard[];
}

// The server exposes only safe checkout metadata, not card details or gateway keys.
export interface PaymentAttempt {
  reference: string;
  requestId: string;
  status: "pending" | "successful" | "failed";
  total: number;
  authorizationUrl?: string;
  order?: Order;
}

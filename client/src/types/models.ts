// Shared models for the customer and administrator interfaces.
export interface Option {
  id: string;
  name: string;
  price: number;
}
export interface Group {
  id: string;
  name: string;
  min: number;
  max: number;
  options: Option[];
}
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
export type Selections = Record<string, string[]>;
export interface CartLine {
  id: string;
  food: Food;
  selections: Selections;
  quantity: number;
}
export interface OrderLine {
  foodId: string;
  name: string;
  image: string;
  quantity: number;
  unitPrice: number;
  total: number;
  options: { group: string; name: string; price: number }[];
}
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
export interface TestCard {
  id: string;
  brand: string;
  last4: string;
  label: string;
}
export interface Catalog {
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

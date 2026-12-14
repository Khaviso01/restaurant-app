// Shared TypeScript models for maintaining consistent data structures
// across the customer interface, administrator interface, and API.

// Individual customisation option with an associated price.
export interface Option {
  id: string;
  name: string;
  price: number;
}

// Customisation group defining available options and selection limits.
export interface Group {
  id: string;
  name: string;
  min: number;
  max: number;
  options: Option[];
}

// Menu item containing pricing, customisation options, and availability.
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

// Restaurant information shared between customer and admin applications.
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

// User profile with role-based account classification.
export interface User {
  id: string;
  name: string;
  surname: string;
  email: string;
  phone: string;
  address: string;
  role: "customer" | "admin";
}

// Map customisation group IDs to their selected option IDs.
export type Selections = Record<string, string[]>;

// Shopping cart entry containing the selected meal and customisations.
export interface CartLine {
  id: string;
  food: Food;
  selections: Selections;
  quantity: number;
}

// Order item snapshot preserving pricing and selected options
// independently of subsequent menu changes.
export interface OrderLine {
  foodId: string;
  name: string;
  image: string;
  quantity: number;
  unitPrice: number;
  total: number;
  options: { group: string; name: string; price: number }[];
}

// Complete customer order, including delivery, pricing,
// fulfilment status, and payment information.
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

  // Payment details supporting transaction tracking and card identification.
  payment: {
    mode: string;
    status: string;
    reference: string;
    paidAt?: string;
    brand?: string;
    last4?: string;
  };
}

// Catalogue response containing menu items, restaurant information,
// optional Paystack configuration, and saved card metadata.
export interface Catalog {
  paystack?: { mode: "test" | "live" };
  menu: Food[];
  restaurant: Restaurant;
  cards?: { id: string; brand: string; last4: string; label: string }[];
}
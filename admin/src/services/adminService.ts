import { Food, FoodSaveInput, Order, Restaurant } from "../types/models";
import { api } from "./api";

// Load current orders independently for periodic analytics refreshes.
export const getOrders = (token: string) =>
  api<Order[]>("/admin/orders", token);

// Load dashboard data concurrently. Authentication is verified by the server.
export async function getDashboard(token: string) {
  const [menu, orders] = await Promise.all([
    api<Food[]>("/admin/menu", token),
    getOrders(token),
  ]);
  return { menu, orders };
}

// Choose the correct request method depending on whether the item exists.
export const saveFood = (token: string, food: FoodSaveInput, id?: string) =>
  api<Food>(
    id ? "/admin/menu/" + id : "/admin/menu",
    token,
    id ? "PUT" : "POST",
    food,
  );

export const deleteFood = (token: string, id: string) =>
  api("/admin/menu/" + id, token, "DELETE");

// Keep order status updates separate from the dashboard rendering.
export const updateOrder = (token: string, id: string, status: string) =>
  api<Order>("/admin/orders/" + id, token, "PUT", { status });

export const saveRestaurant = (token: string, info: Restaurant) =>
  api("/admin/restaurant", token, "PUT", info);

// Only record cash after the delivery has been completed and money received.
export const confirmPayment = (token: string, id: string) =>
  api<Order>("/admin/orders/" + id + "/payment", token, "PUT", { paid: true });

import { CartLine, Order } from "../types/models";
import { api } from "./api";

// All favourite operations are authenticated and scoped to the current customer.
export const getFavourites = (token: string) =>
  api<Order[]>("/favourites", token);

export const setFavourite = (token: string, orderId: string, saved: boolean) =>
  api<{ favourite: boolean }>(
    "/favourites/" + encodeURIComponent(orderId),
    token,
    saved ? "PUT" : "DELETE",
  );

export const prepareReorder = (token: string, orderId: string) =>
  api<Omit<CartLine, "id">[]>(
    "/favourites/" + encodeURIComponent(orderId) + "/reorder",
    token,
    "POST",
  );

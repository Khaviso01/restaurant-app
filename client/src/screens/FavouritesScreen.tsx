import { Heart } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Button } from "../components/common/Button";
import { Empty } from "../components/common/EmptyState";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Heading } from "../components/common/Heading";
import { Link } from "../components/common/Link";
import { OrderSkeleton } from "../components/common/LoadingState";
import { useToast } from "../components/common/Toast";
import { FavouriteOrderCard } from "../components/orders/FavouriteOrderCard";
import { ProfileHeader } from "../components/profile/ProfileHeader";
import {
  getFavourites,
  prepareReorder,
  setFavourite,
} from "../services/favouritesService";
import { store } from "../store";
import { cartActions } from "../store/slices/cartSlice";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { Order } from "../types/models";
import { Navigate } from "../types/navigation";
import { message } from "../utils/errors";
import { uid } from "../utils/id";

// Customer profile screen for managing favourite orders and reordering meals.
export function Favourites({
  token,
  go,
  refresh,
}: {
  token: string;
  go: Navigate;
  refresh: () => Promise<void>;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const mounted = useRef(false);
  const lock = useRef(false);
  const notify = useToast();

  // Retrieve the authenticated customer's saved favourite orders.
  async function load() {
    setLoading(true);
    setError("");

    try {
      const result = await getFavourites(token);
      if (mounted.current) setOrders(result);
    } catch (e) {
      if (mounted.current) setError(message(e));
    } finally {
      if (mounted.current) setLoading(false);
    }
  }

  // Reload favourites when the authentication token changes.
  // Track the component lifecycle to avoid updates after unmounting.
  useEffect(() => {
    mounted.current = true;
    load();

    return () => {
      mounted.current = false;
    };
  }, [token]);

  // Use a shared action lock to prevent concurrent operations
  // and duplicate cart additions from repeated clicks.
  async function act(operation: () => Promise<void>) {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);

    try {
      await operation();
    } catch (e) {
      if (mounted.current) notify(message(e), "error");
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  // Remove the favourite from the server and update the local list.
  const remove = (order: Order) =>
    act(async () => {
      await setFavourite(token, order.id, false);

      if (!mounted.current) return;

      setOrders((old) => old.filter((item) => item.id !== order.id));
      notify("Removed from favourites.");
    });

  // Prepare a saved order using current menu information and pricing.
  const reorder = (order: Order) =>
    act(async () => {
      const draft = await prepareReorder(token, order.id);
      await refresh();

      if (!mounted.current) return;

      // Preserve existing cart items and enforce the 100-line capacity limit.
      if (store.getState().cart.length + draft.length > 100)
        throw new Error("Your cart is full. Remove some items and try again.");

      // Assign unique identifiers before appending the reordered meals.
      store.dispatch(
        cartActions.addMany(draft.map((line) => ({ ...line, id: uid() }))),
      );

      notify("Favourite order added to your cart.");
      go("cart");
    });

  return (
    <View style={[s.container, s.section, { maxWidth: 850, gap: 16 }]}>
      <ProfileHeader title="Favourites" back={() => go("profile")} />

      <Heading
        title="My favourite orders"
        subtitle="Your go-to meals, saved for another feast. Order again using current prices."
        action={<Heart size={24} color={color.ink} />}
      />

      <ErrorBox message={error} />

      {/* Render the appropriate loading, error, populated, or empty state. */}
      {loading ? (
        <OrderSkeleton label="Loading favourites…" />
      ) : error ? (
        <Button label="Try again" onPress={load} />
      ) : orders.length ? (
        <>
          {/* Display saved orders with removal and reorder actions. */}
          {orders.map((order) => (
            <FavouriteOrderCard
              key={order.id}
              order={order}
              busy={busy}
              onRemove={() => remove(order)}
              onReorder={() => reorder(order)}
            />
          ))}

          <Link label="Back to profile" onPress={() => go("profile")} />
        </>
      ) : (
        <Empty
          title="No favourites yet"
          detail="Save an order from your order history to enjoy it again later."
          action={
            <Button label="View order history" onPress={() => go("orders")} />
          }
        />
      )}
    </View>
  );
}
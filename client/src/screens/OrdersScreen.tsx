import React, { useRef, useState } from "react";
import { ArrowLeft } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Button } from "../components/common/Button";
import { Empty } from "../components/common/EmptyState";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Heading } from "../components/common/Heading";
import { Link } from "../components/common/Link";
import { OrderSkeleton } from "../components/common/LoadingState";
import { useToast } from "../components/common/Toast";
import { FavouriteButton } from "../components/orders/FavouriteButton";
import { setFavourite } from "../services/favouritesService";
import { OrderHistoryRow } from "../components/orders/OrderHistoryRow";
import { T } from "../components/common/Typography";
import { color } from "../theme/tokens";
import { api } from "../services/api";
import { s } from "../theme/styles";
import { Order } from "../types/models";
import { Navigate } from "../types/navigation";
import { message } from "../utils/errors";

// Customer order history screen with expandable order details
// and favourite order management.
export function Orders({ token, go }: { token: string; go: Navigate }) {
  // Track retrieved orders, loading states, and request errors.
  const [orders, setOrders] = useState<Order[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");

  const [saving, setSaving] = useState(false);

  // Keep all orders collapsed initially and allow only one expanded order.
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const busy = useRef(false);
  const notify = useToast();

  // Update the favourite status while preventing concurrent save requests.
  async function toggle(order: Order) {
    if (busy.current) return;

    busy.current = true;
    setSaving(true);

    try {
      const result = await setFavourite(token, order.id, !order.favourite);

      // Synchronise the local favourite status with the server response.
      setOrders((old) =>
        old.map((item) =>
          item.id === order.id
            ? { ...item, favourite: result.favourite }
            : item,
        ),
      );

      notify(
        result.favourite ? "Added to favourites." : "Removed from favourites.",
      );
    } catch (e) {
      notify(message(e), "error");
    } finally {
      // Release the action lock regardless of the request outcome.
      busy.current = false;
      setSaving(false);
    }
  }

  // Retrieve the authenticated customer's order history
  // and reset expanded rows when refreshing.
  const load = async () => {
    setLoading(true);
    setExpandedOrderId(null);

    try {
      setOrders(await api<Order[]>("/orders", token));
      setError("");
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  };

  // Fetch order history on initial render and authentication token changes.
  React.useEffect(() => {
    load();
  }, [token]);

  return (
    <View style={[s.container, s.section, { maxWidth: 850, gap: 14 }]}>
      {/* Provide accessible navigation back to the customer profile. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to profile"
        onPress={() => go("profile")}
        style={[s.row, { alignSelf: "flex-start", minHeight: 40 }]}
      >
        <ArrowLeft size={18} color={color.ink} />
        <T weight="medium">Back to profile</T>
      </Pressable>

      {/* Allow manual refresh when no favourite update is in progress. */}
      <Heading
        title="Order history"
        action={
          <Link
            label="Refresh"
            onPress={() => {
              if (!busy.current) load();
            }}
          />
        }
      />

      <ErrorBox message={error} />

      {/* Display loading feedback, order history, or an empty state. */}
      {loading ? (
        <OrderSkeleton label="Loading orders…" compact />
      ) : orders.length ? (
        <View style={{ borderTopWidth: 1, borderColor: color.border }}>
          {/* Render expandable order rows with individual favourite controls. */}
          {orders.map((o) => (
            <OrderHistoryRow
              key={o.id}
              order={o}
              expanded={expandedOrderId === o.id}
              onToggle={() =>
                setExpandedOrderId((current) =>
                  current === o.id ? null : o.id,
                )
              }
            >
              <FavouriteButton
                saved={!!o.favourite}
                disabled={saving}
                onPress={() => toggle(o)}
              />
            </OrderHistoryRow>
          ))}
        </View>
      ) : (
        <Empty
          title="No orders yet"
          detail="Your feasts will appear here after checkout."
          action={<Button label="Browse menu" onPress={() => go("menu")} />}
        />
      )}
    </View>
  );
}
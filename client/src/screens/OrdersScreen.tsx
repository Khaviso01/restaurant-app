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

// Show historical orders and allow customers to save meals or expand receipts.
export function Orders({ token, go }: { token: string; go: Navigate }) {
  const [orders, setOrders] = useState<Order[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // Start with all orders collapsed. Opening one closes the previous order.
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  // Use a synchronous action guard to block repeated heart presses during saving.
  const busy = useRef(false);
  const notify = useToast();

  // Save/remove the order, then reflect the actual server result in its heart.
  async function toggle(order: Order) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      // Trust the persisted favourite state returned by the API.
      const result = await setFavourite(token, order.id, !order.favourite);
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
      busy.current = false;
      setSaving(false);
    }
  }
  // Reload the order history and close any expanded receipt before displaying it.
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
  React.useEffect(() => {
    load();
  }, [token]);
  return (
    <View style={[s.container, s.section, { maxWidth: 850, gap: 14 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to profile"
        onPress={() => go("profile")}
        style={[s.row, { alignSelf: "flex-start", minHeight: 40 }]}
      >
        <ArrowLeft size={18} color={color.ink} />
        <T weight="medium">Back to profile</T>
      </Pressable>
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
      {loading ? (
        <OrderSkeleton label="Loading orders…" compact />
      ) : orders.length ? (
        <View style={{ borderTopWidth: 1, borderColor: color.border }}>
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

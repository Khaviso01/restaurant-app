import { RefreshCw } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { ConfirmModal } from "../components/common/ConfirmModal";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Heading } from "../components/common/Heading";
import { Link } from "../components/common/Link";
import { useToast } from "../components/common/Toast";
import { T } from "../components/common/Typography";
import { Logo } from "../components/layout/Logo";
import { Sidebar } from "../components/layout/Sidebar";
import { useLayout } from "../hooks/useLayout";
import { Analytics } from "../screens/AnalyticsScreen";
import { FoodEditor } from "../screens/FoodEditorScreen";
import { AdminLogin } from "../screens/LoginScreen";
import { MenuManager } from "../screens/MenuScreen";
import { OrderManager } from "../screens/OrdersScreen";
import { RestaurantForm } from "../screens/RestaurantScreen";
import {
  confirmPayment,
  deleteFood,
  getDashboard,
  getOrders,
  saveFood,
  saveRestaurant,
  updateOrder,
} from "../services/adminService";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { Catalog, Food, Order, User } from "../types/models";
import { errorText } from "../utils/errors";

// Coordinate staff authentication, dashboard data and protected administrative screens.
export type Props = {
  catalog: Catalog;
  user: User | null;
  token: string;
  onAuth: (token: string, user: User) => void;
  logout: () => void;
  client: () => void;
  refresh: () => Promise<void>;
};

export function Admin({
  catalog,
  user,
  token,
  onAuth,
  logout,
  client,
  refresh,
}: Props) {
  const { wide } = useLayout();
  // Retain the active staff section, menu editor and loaded dashboard records.
  const [page, setPage] = useState("Overview"),
    [open, setOpen] = useState(false),
    [foods, setFoods] = useState<Food[]>([]),
    [orders, setOrders] = useState<Order[]>([]),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [editing, setEditing] = useState<Food | null | undefined>(undefined),
    [confirmLogout, setConfirmLogout] = useState(false);
  const notify = useToast();
  // Avoid loading protected data unless the restored account has the administrator role.
  const authorized = user?.role === "admin";
  // Load administration data only for an authenticated staff account.
  const load = async () => {
    if (!authorized) return;
    setLoading(true);
    setError("");
    try {
      // Fetch menu items and order history together to populate the workspace.
      const { menu, orders: history } = await getDashboard(token);
      setFoods(menu);
      setOrders(history);
    } catch (e) {
      setError(errorText(e));
      notify(errorText(e), "error");
    } finally {
      setLoading(false);
    }
  };
  // Reload the dashboard whenever the authenticated session changes.
  useEffect(() => {
    load();
  }, [token, authorized]);
  // Refresh revenue from new customer orders while either analytics screen is open.
  // Poll only the order list, and ignore responses after navigation or sign-out.
  useEffect(() => {
    if (!authorized || (page !== "Overview" && page !== "Analytics")) return;
    let active = true;
    let requesting = false;
    // Prevent overlapping background requests if an order refresh is slow.
    const update = async () => {
      if (requesting) return;
      requesting = true;
      try {
        const history = await getOrders(token);
        if (active) setOrders(history);
      } catch {
        // Manual Refresh still reports connection errors; background retries stay quiet.
      } finally {
        requesting = false;
      }
    };
    update();
    // Stop polling when staff leave the overview or analytics screen.
    const timer = setInterval(update, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [authorized, token, page]);
  // Reset editor and mobile navigation state when switching sections.
  const navigate = (p: string) => {
    setPage(p);
    setEditing(undefined);
    setOpen(false);
  };
  // Render the sign-in screen rather than exposing administrative content to visitors.
  if (!authorized)
    return (
      <ScrollView style={s.page} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={[s.container, s.section, { maxWidth: 540, gap: 20 }]}>
          <Logo />
          <Link label="Return to customer app" onPress={client} />
          <Heading
            title="Restaurant workspace"
            subtitle="Sign in with an administrator account to manage Feasts at K."
          />
          <AdminLogin
            onAuth={(t, u) => {
              onAuth(t, u);
              notify("Signed in successfully.");
            }}
          />
        </View>
      </ScrollView>
    );
  return (
    <View
      style={{
        flex: 1,
        flexDirection: wide ? "row" : "column",
        backgroundColor: "#F6F5F1",
      }}
    >
      <Sidebar
        wide={wide}
        open={open}
        setOpen={setOpen}
        page={page}
        navigate={navigate}
        client={client}
        logout={() => setConfirmLogout(true)}
        user={user}
      />
      <ScrollView
        key={page}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: wide ? 32 : 16, gap: 15 }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[s.row, { justifyContent: "space-between", flexWrap: "wrap" }]}
        >
          <T style={s.muted}>Workspace / {page}</T>
          <Link
            label={loading ? "Loading…" : "Refresh"}
            onPress={load}
            icon={<RefreshCw size={16} color={color.ink} />}
          />
        </View>
        <ErrorBox message={error} />
        {(page === "Overview" || page === "Analytics") && (
          <Analytics
            orders={orders}
            foods={foods}
            overview={page === "Overview"}
            openOrders={() => navigate("Orders")}
          />
        )}
        {page === "Food menu" && (
          <>
            {editing !== undefined ? (
              <FoodEditor
                item={editing}
                cancel={() => setEditing(undefined)}
                save={async (item) => {
                  // Save the current item and reload both the staff menu and public catalogue.
                  await saveFood(token, item, editing?.id);
                  setEditing(undefined);
                  await Promise.all([load(), refresh()]);
                  notify("Food item saved.");
                }}
              />
            ) : (
              <MenuManager
                foods={foods}
                edit={setEditing}
                remove={async (id) => {
                  try {
                    // Delete the item on the server before refreshing the visible data.
                    await deleteFood(token, id);
                    await Promise.all([load(), refresh()]);
                    notify("Food item deleted.");
                  } catch (e) {
                    setError(errorText(e));
                    notify(errorText(e), "error");
                  }
                }}
              />
            )}
          </>
        )}
        {page === "Orders" && (
          <OrderManager
            orders={orders}
            markPaid={async (id) => {
              try {
                // Record cash only through the dedicated server endpoint.
                const changed = await confirmPayment(token, id);
                setOrders((old) => old.map((o) => (o.id === id ? changed : o)));
                notify("Cash payment recorded.");
              } catch (e) {
                setError(errorText(e));
                notify(errorText(e), "error");
              }
            }}
            update={async (id, status) => {
              try {
                // Update the affected order using the validated response instead of an optimistic status.
                const changed = await updateOrder(token, id, status);
                setOrders((old) => old.map((o) => (o.id === id ? changed : o)));
                notify("Order status updated.");
              } catch (e) {
                setError(errorText(e));
                notify(errorText(e), "error");
              }
            }}
          />
        )}
        {page === "Restaurant" && (
          <RestaurantForm
            key={JSON.stringify(catalog.restaurant)}
            restaurant={catalog.restaurant}
            save={async (info) => {
              // Refresh the shared restaurant settings after the server accepts the edit.
              await saveRestaurant(token, info);
              await refresh();
              notify("Restaurant information updated.");
            }}
          />
        )}
        <View style={{ height: 20 }} />
        <T style={{ fontSize: 12, color: color.muted }}>
          Feasts at K · Restaurant administration
        </T>
      </ScrollView>
      <ConfirmModal
        visible={confirmLogout}
        title="Sign out?"
        description="Are you sure you want to sign out of the admin workspace?"
        confirmLabel="Yes, sign out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          // Reset the staff workspace before ending the admin session.
          setPage("Overview");
          setOpen(false);
          logout();
          notify("Signed out successfully.");
        }}
      />
    </View>
  );
}

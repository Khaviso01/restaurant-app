import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { ConfirmModal } from "../components/common/ConfirmModal";
import { useToast } from "../components/common/Toast";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Heading } from "../components/common/Heading";
import { Link } from "../components/common/Link";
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
  deleteFood,
  getDashboard,
  getOrders,
  saveFood,
  saveRestaurant,
  updateOrder,
  confirmPayment,
} from "../services/adminService";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { Catalog, Food, Order, User } from "../types/models";
import { errorText } from "../utils/errors";

// Define the catalogue, authentication state, and session management callbacks.
export type Props = {
  catalog: Catalog;
  user: User | null;
  token: string;
  onAuth: (token: string, user: User) => void;
  logout: () => void;
  client: () => void;
  refresh: () => Promise<void>;
};

// Coordinate navigation, data management, and restaurant administration features.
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

  // Manage navigation, dashboard data, editing, and confirmation states.
  const [page, setPage] = useState("Overview"),
    [open, setOpen] = useState(false),
    [foods, setFoods] = useState<Food[]>([]),
    [orders, setOrders] = useState<Order[]>([]),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [editing, setEditing] = useState<Food | null | undefined>(undefined),
    [confirmLogout, setConfirmLogout] = useState(false);

  const notify = useToast();
  const authorized = user?.role === "admin";

  // Retrieve menu items and order history for authenticated administrators.
  const load = async () => {
    if (!authorized) return;

    setLoading(true);
    setError("");

    try {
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

  // Reload dashboard data whenever the authentication session changes.
  useEffect(() => {
    load();
  }, [token, authorized]);

  // Automatically refresh order data while the analytics screens are active.
  useEffect(() => {
    if (!authorized || (page !== "Overview" && page !== "Analytics")) return;

    let active = true;
    let requesting = false;

    const update = async () => {
      // Prevent overlapping background requests.
      if (requesting) return;

      requesting = true;

      try {
        const history = await getOrders(token);

        if (active) setOrders(history);
      } catch {
        // Keep background retries quiet while manual refresh reports errors.
      } finally {
        requesting = false;
      }
    };

    update();

    // Poll order data every ten seconds to keep revenue metrics updated.
    const timer = setInterval(update, 10000);

    // Stop polling and ignore outstanding responses after navigation or sign-out.
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [authorized, token, page]);

  // Reset editing and close mobile navigation when switching pages.
  const navigate = (p: string) => {
    setPage(p);
    setEditing(undefined);
    setOpen(false);
  };

  // Restrict the administration workspace to authenticated admin accounts.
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

      {/* Render the selected workspace using a responsive content layout. */}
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
          <Link label={loading ? "Loading…" : "Refresh"} onPress={load} />
        </View>

        <ErrorBox message={error} />

        {/* Reuse analytics components for the overview and detailed reports. */}
        {(page === "Overview" || page === "Analytics") && (
          <Analytics
            orders={orders}
            foods={foods}
            overview={page === "Overview"}
            openOrders={() => navigate("Orders")}
          />
        )}

        {/* Switch between menu management and food creation or editing. */}
        {page === "Food menu" && (
          <>
            {editing !== undefined ? (
              <FoodEditor
                item={editing}
                cancel={() => setEditing(undefined)}
                save={async (item) => {
                  await saveFood(token, item, editing?.id);
                  setEditing(undefined);

                  // Synchronise admin data and the shared customer catalogue.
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

        {/* Manage customer orders, fulfilment statuses, and cash payments. */}
        {page === "Orders" && (
          <OrderManager
            orders={orders}
            markPaid={async (id) => {
              try {
                const changed = await confirmPayment(token, id);

                // Replace only the order affected by the payment confirmation.
                setOrders((old) => old.map((o) => (o.id === id ? changed : o)));
                notify("Cash payment recorded.");
              } catch (e) {
                setError(errorText(e));
                notify(errorText(e), "error");
              }
            }}
            update={async (id, status) => {
              try {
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

        {/* Persist restaurant settings and refresh the shared catalogue. */}
        {page === "Restaurant" && (
          <RestaurantForm
            key={JSON.stringify(catalog.restaurant)}
            restaurant={catalog.restaurant}
            save={async (info) => {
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

      {/* Require confirmation before ending the administrator session. */}
      <ConfirmModal
        visible={confirmLogout}
        title="Sign out?"
        description="Are you sure you want to sign out of the admin workspace?"
        confirmLabel="Yes, sign out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          setPage("Overview");
          setOpen(false);
          logout();
          notify("Signed out successfully.");
        }}
      />
    </View>
  );
}
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import { useSelector } from "react-redux";
import { ConfirmModal } from "../components/common/ConfirmModal";
import { useToast } from "../components/common/Toast";
import { T } from "../components/common/Typography";
import { AppDownloadSection } from "../components/layout/AppDownloadSection";
import { BottomNavigation } from "../components/layout/BottomNavigation";
import { Footer } from "../components/layout/Footer";
import { Header } from "../components/layout/Header";
import { AccountSection } from "../components/profile/accountSections";
import { useLayout } from "../hooks/useLayout";
import { PaymentReturn } from "../screens/PaymentReturnScreen";
import { PasswordReset } from "../screens/PasswordResetScreen";
import { Auth } from "../screens/AuthScreen";
import { Cart } from "../screens/CartScreen";
import { Checkout } from "../screens/CheckoutScreen";
import { Favourites } from "../screens/FavouritesScreen";
import { FoodDetails } from "../screens/FoodDetailsScreen";
import { Home } from "../screens/HomeScreen";
import { Menu } from "../screens/MenuScreen";
import { OrderConfirmation } from "../screens/OrderConfirmationScreen";
import { Orders } from "../screens/OrdersScreen";
import { EditProfile } from "../screens/EditProfileScreen";
import { Profile } from "../screens/ProfileScreen";
import { RootState } from "../store/index";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { CartLine, Catalog, Food, Order, User } from "../types/models";
import { Navigate } from "../types/navigation";

// Store customer screen components in a shared routing context.
const RouteContext = createContext<Record<string, React.ReactNode>>({});

// Resolve and render the requested customer screen by its route name.
export function CustomerRoute({ name }: { name: string }) {
  return <>{useContext(RouteContext)[name] || null}</>;
}

export type Props = {
  catalog: Catalog;
  user: User | null;
  token: string;
  page: string;
  go: Navigate;
  onAuth: (token: string, user: User) => void;
  onUser: (user: User) => void;
  logout: () => void;
  refresh: () => Promise<void>;
  admin: () => void;
};

// Coordinate customer navigation, authentication, shopping, and account management.
export function Customer(props: React.PropsWithChildren<Props>) {
  const { catalog, user, token, page, go, onAuth, onUser, logout, admin } =
    props;

  const { wide } = useLayout();
  const cart = useSelector((state: RootState) => state.cart);

  // Manage browsing filters, selected meals, cart editing, and order confirmation.
  const [category, setCategory] = useState("All"),
    [search, setSearch] = useState(""),
    [selected, setSelected] = useState<Food | null>(null),
    [editing, setEditing] = useState<CartLine | null>(null),
    [afterLogin, setAfterLogin] = useState("profile"),
    [confirmed, setConfirmed] = useState<Order | null>(null);

  const signingOut = useRef(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [accountSection, setAccountSection] =
    useState<AccountSection>("personal");

  const notify = useToast();

  // Restrict promotional content and footer visibility to browsing pages.
  const showBrowsingFooter = page === "home" || page === "menu";

  // Maintain consistent background styling across customer account screens.
  const plainSurface = [
    "menu",
    "profile",
    "edit-profile",
    "favourites",
    "orders",
  ].includes(page);

  // Calculate the total item quantity for navigation cart indicators.
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);

  // Reuse the food details screen for new selections and existing cart items.
  const showFood = (food: Food, line?: CartLine) => {
    setSelected(food);
    setEditing(line || null);
    go("food");
  };

  // Reset search filters when navigating to a different menu category.
  const menu = (cat = "All") => {
    setCategory(cat);
    setSearch("");
    go("menu");
  };

  // Preserve the requested destination when customer authentication is required.
  const requireUser = (dest: string) => {
    if (user?.role === "customer") go(dest);
    else {
      setAfterLogin(dest);
      go("login");
    }
  };

  // Route protected destinations through the authentication check.
  const navigate = (dest: string) => {
    if (
      ["profile", "edit-profile", "favourites", "orders", "checkout"].includes(
        dest,
      )
    )
      requireUser(dest);
    else if (dest === "menu") menu();
    else go(dest);
  };

  // Protect authenticated routes and handle missing screen-specific data.
  useEffect(() => {
    if (page === "home") signingOut.current = false;

    // Discard abandoned authentication redirects when returning to browsing.
    if (["home", "menu", "food", "cart"].includes(page))
      setAfterLogin("profile");

    if (
      !signingOut.current &&
      ["profile", "edit-profile", "favourites", "orders", "checkout"].includes(
        page,
      ) &&
      !user
    ) {
      setAfterLogin(page);
      go("login");
    }

    // Redirect when required food or order confirmation data is unavailable.
    if (page === "food" && !selected) go("menu");
    if (page === "confirmed" && !confirmed) go("orders");
  }, [page, user, selected, confirmed]);

  // Handle successful authentication and restore the intended destination.
  const authDone = (t: string, u: User, registering = false) => {
    onAuth(t, u);

    if (u.role === "admin") {
      admin();
      return;
    }

    // New customers land on Home unless registration is part of checkout.
    const destination =
      registering && afterLogin !== "checkout" ? "home" : afterLogin;

    setAfterLogin("profile");
    go(destination);
  };

  // Store the completed order before displaying its confirmation screen.
  const completeOrder = (order: Order) => {
    setConfirmed(order);
    go("confirmed");
  };

  // Register customer screens with their required data and navigation callbacks.
  const screens: Record<string, React.ReactNode> = {
    home: <Home catalog={catalog} menu={menu} showFood={showFood} />,

    menu: (
      <Menu
        catalog={catalog}
        category={category}
        setCategory={setCategory}
        search={search}
        setSearch={setSearch}
        showFood={showFood}
      />
    ),

    food: selected ? (
      <FoodDetails
        key={selected.id + (editing?.id || "")}
        food={selected}
        line={editing}
        go={go}
      />
    ) : null,

    cart: (
      <Cart
        catalog={catalog}
        go={go}
        edit={showFood}
        checkout={() => requireUser("checkout")}
      />
    ),

    // Authentication and password recovery screens.
    login: <Auth catalog={catalog} mode="login" go={go} onAuth={authDone} />,

    register: (
      <Auth
        catalog={catalog}
        mode="register"
        go={go}
        onAuth={(t, u) => authDone(t, u, true)}
      />
    ),

    "forgot-password": <PasswordReset key="forgot" go={go} />,

    "reset-password": (
      <PasswordReset key="reset" reset go={go} onReset={logout} />
    ),

    // Account management screens share the selected profile section.
    profile: user ? (
      <Profile
        key={user.id}
        user={user}
        token={token}
        onUser={onUser}
        section={accountSection}
        selectSection={setAccountSection}
        logout={() => setConfirmLogout(true)}
        go={go}
      />
    ) : null,

    "edit-profile": user ? (
      <EditProfile
        key={user.id}
        user={user}
        token={token}
        onUser={onUser}
        section={accountSection}
        selectSection={setAccountSection}
        logout={() => setConfirmLogout(true)}
        go={go}
      />
    ) : null,

    favourites:
      user?.role === "customer" ? (
        <Favourites
          key={user.id}
          token={token}
          go={go}
          refresh={props.refresh}
        />
      ) : null,

    // Coordinate checkout, payment return, and order confirmation.
    checkout: user ? (
      <Checkout
        catalog={catalog}
        user={user}
        token={token}
        go={go}
        done={completeOrder}
      />
    ) : null,

    "payment-return": (
      <PaymentReturn
        token={token}
        user={user}
        go={go}
        signIn={requireUser}
        done={completeOrder}
      />
    ),

    confirmed: confirmed ? (
      <OrderConfirmation confirmed={confirmed} go={go} menu={menu} />
    ) : null,

    orders: user ? <Orders token={token} go={go} /> : null,
  };

  return (
    <View style={s.page}>
      {/* Keep profile-related routes grouped under the Profile navigation item. */}
      <Header
        page={
          ["edit-profile", "favourites", "orders"].includes(page)
            ? "profile"
            : page
        }
        count={count}
        user={user}
        go={go}
        navigate={navigate}
        menu={menu}
        requireUser={requireUser}
      />

      <ScrollView
        key={page}
        style={{
          flex: 1,
          backgroundColor: plainSurface ? color.paper : color.canvas,
        }}
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Make registered screens available to nested route components. */}
        <RouteContext.Provider value={screens}>
          {props.children}
        </RouteContext.Provider>

        {showBrowsingFooter && <View style={{ flex: 1 }} />}

        {/* Display app promotion, restaurant information, and staff access. */}
        {showBrowsingFooter && (
          <>
            {Platform.OS === "web" && <AppDownloadSection />}

            <Footer
              restaurant={catalog.restaurant}
              go={navigate}
              attached={Platform.OS === "web"}
            />

            <View
              style={{
                backgroundColor: color.ink,
                paddingBottom: 15,
                alignItems: "center",
              }}
            >
              <Pressable onPress={admin}>
                <T style={{ color: "#B8B7B1", fontSize: 12 }}>Staff access ↗</T>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>

      {/* Confirm sign-out before clearing the customer session. */}
      <ConfirmModal
        visible={confirmLogout}
        title="Sign out?"
        description="Are you sure you want to sign out of your account?"
        confirmLabel="Yes, sign out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);

          // Reset account navigation and bypass the guest route guard during logout.
          signingOut.current = true;
          setAccountSection("personal");
          setAfterLogin("profile");

          logout();
          go("home");
          notify("Signed out successfully.");
        }}
      />

      {/* Provide bottom navigation on smaller screens with live cart quantities. */}
      {!wide && (
        <BottomNavigation
          page={
            ["edit-profile", "favourites", "orders"].includes(page)
              ? "profile"
              : page
          }
          count={count}
          navigate={navigate}
        />
      )}
    </View>
  );
}
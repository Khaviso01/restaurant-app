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
import { Auth } from "../screens/AuthScreen";
import { Cart } from "../screens/CartScreen";
import { Checkout } from "../screens/CheckoutScreen";
import { EditProfile } from "../screens/EditProfileScreen";
import { Favourites } from "../screens/FavouritesScreen";
import { FoodDetails } from "../screens/FoodDetailsScreen";
import { GoogleReturn } from "../screens/GoogleReturnScreen";
import { Home } from "../screens/HomeScreen";
import { Menu } from "../screens/MenuScreen";
import { OrderConfirmation } from "../screens/OrderConfirmationScreen";
import { Orders } from "../screens/OrdersScreen";
import { PasswordReset } from "../screens/PasswordResetScreen";
import { PaymentReturn } from "../screens/PaymentReturnScreen";
import { Profile } from "../screens/ProfileScreen";
import { RootState } from "../store/index";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { CartLine, Catalog, Food, Order, User } from "../types/models";
import { Navigate } from "../types/navigation";

// Keep customer navigation, session restrictions and cart state together across routes.
const RouteContext = createContext<Record<string, React.ReactNode>>({});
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

export function Customer(props: React.PropsWithChildren<Props>) {
  const { catalog, user, token, page, go, onAuth, onUser, logout, admin } =
    props;
  const { wide } = useLayout();
  // Track the actual viewport available to the full-bleed homepage hero.
  const [heroViewportHeight, setHeroViewportHeight] = useState(0);
  const cart = useSelector((state: RootState) => state.cart);
  // Keep menu filters, selected meals and checkout destination alive across route changes.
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
  // Only browsing pages show the app promotion, footer and staff link.
  const showBrowsingFooter = page === "home" || page === "menu";
  // Use the flat application canvas on account, checkout and order screens.
  const plainSurface = [
    "menu",
    "profile",
    "edit-profile",
    "favourites",
    "orders",
  ].includes(page);
  // Show the combined quantity of all cart lines in navigation.
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  // Reuse the same detail screen for new items and cart-line edits.
  const showFood = (food: Food, line?: CartLine) => {
    setSelected(food);
    setEditing(line || null);
    go("food");
  };
  // Reset the search when navigating to another category.
  const menu = (cat = "All") => {
    setCategory(cat);
    setSearch("");
    go("menu");
  };
  // Remember the requested destination so login can resume the checkout flow.
  const requireUser = (dest: string) => {
    if (user?.role === "customer") go(dest);
    else {
      setAfterLogin(dest);
      go("login");
    }
  };
  // Route protected account and checkout destinations through the login guard.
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
  // Protect authenticated routes even when a visitor enters the URL directly.
  useEffect(() => {
    if (page === "home") signingOut.current = false;
    // Leaving authentication to browse discards an abandoned checkout redirect.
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
    // Return to the menu or history if a direct link lacks its required in-memory selection.
    if (page === "food" && !selected) go("menu");
    if (page === "confirmed" && !confirmed) go("orders");
  }, [page, user, selected, confirmed]);
  // New accounts land on Home unless signup is needed to continue checkout.
  // Existing customers keep their requested sign-in destination.
  const authDone = (t: string, u: User, registering = false, resume = afterLogin) => {
    onAuth(t, u);
    if (u.role === "admin") {
      admin();
      return;
    }
    const destination =
      registering && resume !== "checkout" ? "home" : resume;
    setAfterLogin("profile");
    go(destination);
  };
  // Keep the confirmed server order available for the receipt screen.
  const completeOrder = (order: Order) => {
    setConfirmed(order);
    go("confirmed");
  };
  // Map route names to reusable screens with shared catalogue and navigation callbacks.
  const screens: Record<string, React.ReactNode> = {
    home: <Home catalog={catalog} menu={menu} showFood={showFood} heroHeight={heroViewportHeight} />,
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
    login: <Auth catalog={catalog} mode="login" go={go} onAuth={authDone} destination={afterLogin} />,
    register: (
      <Auth
        catalog={catalog}
        mode="register"
        destination={afterLogin}
        go={go}
        onAuth={(t, u) => authDone(t, u, true)}
      />
    ),
    "google-return": <GoogleReturn go={go} onAuth={authDone} />,
    "forgot-password": <PasswordReset key="forgot" go={go} />,
    "reset-password": (
      <PasswordReset key="reset" reset go={go} onReset={logout} />
    ),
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
        onLayout={({ nativeEvent }) => setHeroViewportHeight(nativeEvent.layout.height)}
        key={page}
        style={{
          flex: 1,
          backgroundColor: plainSurface ? color.paper : color.canvas,
        }}
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        <RouteContext.Provider value={screens}>
          {props.children}
        </RouteContext.Provider>
        {showBrowsingFooter && <View style={{ flex: 1 }} />}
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
                <T style={{ color: "#B8B7B1", fontSize: 14 }}>Administrator access</T>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
      <ConfirmModal
        visible={confirmLogout}
        title="Sign out?"
        description="Are you sure you want to sign out of your account?"
        confirmLabel="Yes, sign out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          // Explicitly return home rather than triggering the guest route guard.
          signingOut.current = true;
          setAccountSection("personal");
          setAfterLogin("profile");
          logout();
          go("home");
          notify("Signed out successfully.");
        }}
      />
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

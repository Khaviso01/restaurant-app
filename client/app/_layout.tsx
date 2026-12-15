import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  useFonts,
} from "@expo-google-fonts/geist";
import { Slot, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Linking, Platform, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Provider } from "react-redux";
import { Button } from "../src/components/common/Button";
import { ErrorBox } from "../src/components/common/ErrorMessage";
import { LoadingState } from "../src/components/common/LoadingState";
import { ToastProvider } from "../src/components/common/Toast";
import { Logo } from "../src/components/layout/Logo";
import { useSession } from "../src/hooks/useSession";
import { Customer } from "../src/navigation/CustomerShell";
import { store } from "../src/store";
import { restoreCart } from "../src/store/persistence";
import { color } from "../src/theme/tokens";

// Maintain authentication, cart state and shared navigation across customer routes.
function CustomerLayout() {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();

  // Resolve the current customer page from the Expo Router pathname.
  const page = pathname === "/" ? "home" : pathname.split("/")[1];

  const go = (destination: string) =>
    router.navigate(
      (destination === "home" ? "/" : "/" + destination) as never,
    );

  // Load Geist font weights for consistent application typography.
  const [loaded, fontError] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
  });

  // Restore previously saved cart items when the application starts.
  useEffect(() => {
    restoreCart();
  }, []);

  // Open the administrator workspace using platform-specific navigation.
  const openAdmin = () => {
    if (Platform.OS === "web")
      window.location.assign(
        window.location.port === "8081"
          ? "http://localhost:3000/admin"
          : "/admin",
      );
    else
      Linking.openURL(
        (process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:3000") + "/admin",
      );
  };

  // Display a loading or recovery screen until application dependencies are ready.
  if (!session.ready || !session.catalog || (!loaded && !fontError)) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 19,
          padding: 24,
          backgroundColor: color.canvas,
        }}
      >
        <Logo />

        {session.error ? (
          <>
            <ErrorBox message={session.error} />
            <Button label="Retry connection" onPress={session.init} />
          </>
        ) : (
          <LoadingState
            label="Getting your feast ready…"
            detail="Fresh flavours are on the way."
          />
        )}
      </View>
    );
  }

  // Connect session management and route navigation to the customer application shell.
  return (
    <Customer
      catalog={session.catalog}
      user={session.user}
      token={session.token}
      page={page}
      go={go}
      onAuth={session.onAuth}
      onUser={session.setUser}
      logout={session.logout}
      refresh={session.refresh}
      admin={openAdmin}
    >
      {/* Render the active route within the persistent customer layout. */}
      <Slot />
    </Customer>
  );
}

// Configure global state, safe area handling and application-wide notifications.
export default function RootLayout() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <SafeAreaView
          style={{ flex: 1, backgroundColor: color.canvas }}
          edges={["top", "bottom", "left", "right"]}
        >
          <StatusBar style="dark" />

          <ToastProvider>
            <CustomerLayout />
          </ToastProvider>
        </SafeAreaView>
      </SafeAreaProvider>
    </Provider>
  );
}
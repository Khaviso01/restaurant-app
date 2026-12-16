import { BebasNeue_400Regular } from "@expo-google-fonts/bebas-neue/400Regular";
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  useFonts,
} from "@expo-google-fonts/geist";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Button } from "./components/common/Button";
import { ErrorBox } from "./components/common/ErrorMessage";
import { ToastProvider } from "./components/common/Toast";
import { T } from "./components/common/Typography";
import { Logo } from "./components/layout/Logo";
import { useSession } from "./hooks/useSession";
import { Admin } from "./navigation/AdminShell";
import { color } from "./theme/tokens";

// Dedicated administrator entry point: customer screens are never bundled here.
function Workspace() {
  const session = useSession();
  // Load the Geist font family before rendering the dashboard typography.
  // Load Geist for general text and Bebas Neue for display headings.
  const [loaded, fontError] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    BebasNeue_400Regular,
  });
  // Display startup recovery until the shared catalogue and session are available.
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
          <>
            <ActivityIndicator color={color.ink} />
            <T>Preparing your workspace…</T>
          </>
        )}
      </View>
    );
  }
  return (
    <Admin
      catalog={session.catalog}
      user={session.user}
      token={session.token}
      onAuth={session.onAuth}
      logout={session.logout}
      client={() =>
        window.location.assign(
          window.location.port === "8082" ? "http://localhost:3000/" : "/",
        )
      }
      refresh={session.refresh}
    />
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: color.canvas }}>
        <ToastProvider>
          <Workspace />
        </ToastProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

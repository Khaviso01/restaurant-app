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

// Dedicated administrator workspace, separate from the customer interface.
function Workspace() {
  const session = useSession();

  // Load Geist font variants for consistent application typography.
  const [loaded, fontError] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
  });

  // Wait for session initialisation, catalogue retrieval, and font loading.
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

        {/* Display connection errors with retry functionality or loading feedback. */}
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

  // Pass session data and authentication callbacks to the admin shell.
  return (
    <Admin
      catalog={session.catalog}
      user={session.user}
      token={session.token}
      onAuth={session.onAuth}
      logout={session.logout}
      client={() =>
        // Resolve the customer application URL for development or production.
        window.location.assign(
          window.location.port === "8082" ? "http://localhost:3000/" : "/",
        )
      }
      refresh={session.refresh}
    />
  );
}

// Root component providing safe area support and global toast notifications.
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
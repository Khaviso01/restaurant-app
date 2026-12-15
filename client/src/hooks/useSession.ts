import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { api } from "../services/api";
import { Catalog, User } from "../types/models";

// Own the API catalogue and customer session independently of the navigation UI.
export function useSession() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  // Keep this account role's saved session separate from the other application.
  const sessionKey = "feasts.customer.session";

  // Refresh the shared catalogue after reconnecting or returning to the app.
  const refresh = async () => {
    setCatalog(await api<Catalog>("/catalog"));
    setError("");
  };

  // Restore only a valid session for this application's role.
  const init = async () => {
    try {
      await refresh();
      // Check the saved bearer token against the server before restoring the user.
      const saved = await AsyncStorage.getItem(sessionKey);
      if (saved) {
        // Discard invalid or unauthorized saved sessions instead of trusting local storage.
        try {
          const profile = await api<User>("/profile", saved);
          if (profile.role !== "customer")
            throw new Error("Invalid account role.");
          setUser(profile);
          setToken(saved);
        } catch {
          await AsyncStorage.removeItem(sessionKey);
        }
      }
      // Mark startup complete after catalogue and session restoration finish.
      setReady(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to connect.");
    }
  };
  // Initialize the catalogue and session when the application mounts.
  useEffect(() => {
    init();
  }, []);

  // Keep tokens in this client's own storage namespace.
  const onAuth = (value: string, profile: User) => {
    if (profile.role !== "customer") return;
    setToken(value);
    setUser(profile);
    AsyncStorage.setItem(sessionKey, value).catch(() => {});
  };
  // Revoke the server session and remove the local credentials on sign-out.
  const logout = () => {
    if (token) api("/logout", token, "POST").catch(() => {});
    AsyncStorage.removeItem(sessionKey).catch(() => {});
    setToken("");
    setUser(null);
  };
  return {
    catalog,
    user,
    token,
    ready,
    error,
    refresh,
    init,
    onAuth,
    logout,
    setUser,
  };
}

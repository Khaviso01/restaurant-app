import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { api } from "../services/api";
import { Catalog, User } from "../types/models";

// Centralise catalogue management and administrator authentication
// independently of the navigation and presentation components.
export function useSession() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  // Use a dedicated storage key to separate admin and customer sessions.
  const sessionKey = "feasts.admin.session";

  // Retrieve the latest restaurant catalogue and clear previous errors.
  const refresh = async () => {
    setCatalog(await api<Catalog>("/catalog"));
    setError("");
  };

  // Initialise the catalogue and restore an existing administrator session.
  const init = async () => {
    try {
      await refresh();
      const saved = await AsyncStorage.getItem(sessionKey);

      if (saved) {
        try {
          // Validate the stored token and enforce administrator role access.
          const profile = await api<User>("/profile", saved);

          if (profile.role !== "admin")
            throw new Error("Invalid account role.");

          setUser(profile);
          setToken(saved);
        } catch {
          // Remove expired, invalid, or unauthorised sessions.
          await AsyncStorage.removeItem(sessionKey);
        }
      }

      setReady(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to connect.");
    }
  };

  // Initialise session and catalogue data when the hook mounts.
  useEffect(() => {
    init();
  }, []);

  // Accept authenticated administrators and persist their session tokens.
  const onAuth = (value: string, profile: User) => {
    if (profile.role !== "admin") return;

    setToken(value);
    setUser(profile);
    AsyncStorage.setItem(sessionKey, value).catch(() => {});
  };

  // Request server-side logout and clear locally stored authentication data.
  const logout = () => {
    if (token) api("/logout", token, "POST").catch(() => {});

    AsyncStorage.removeItem(sessionKey).catch(() => {});
    setToken("");
    setUser(null);
  };

  // Expose session state and management actions to consuming components.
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
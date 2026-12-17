import AsyncStorage from "@react-native-async-storage/async-storage";
import { Linking, Platform } from "react-native";
import { User } from "../types/models";
import { api } from "./api";

// Persist the pending Google authentication flow across redirects.
const key = "feasts.customer.google.pending";

// Restrict post-authentication navigation to supported customer destinations.
const destinations = [
  "profile",
  "edit-profile",
  "favourites",
  "orders",
  "checkout",
];

export type GoogleFlow = {
  state: string;
  secret: string;
  receipt?: string;
  destination: string;
  mode: "login" | "register";
};

export type GoogleIdentity = {
  name: string;
  surname: string;
  email: string;
};

// Represent the possible outcomes of Google authentication.
export type GoogleResult =
  | { status: "pending" | "failed" }
  | { status: "profile_required"; identity: GoogleIdentity }
  | { status: "link_required"; email: string }
  | { status: "complete"; token: string; user: User; created: boolean };

// Initialise Google OAuth using the appropriate platform configuration.
export async function startGoogle(
  destination: string,
  mode: "login" | "register",
) {
  const response = await api<{
    authorizationUrl: string;
    state: string;
    secret: string;
  }>(
    "/auth/google/start",
    undefined,
    "POST",
    { platform: Platform.OS === "web" ? "web" : "native" },
  );

  // Preserve the requested destination and authentication mode across redirects.
  const flow: GoogleFlow = {
    state: response.state,
    secret: response.secret,
    destination: destinations.includes(destination)
      ? destination
      : "profile",
    mode,
  };

  await AsyncStorage.setItem(key, JSON.stringify(flow));

  try {
    // Redirect web users directly and open the browser on native devices.
    if (Platform.OS === "web") {
      window.location.assign(response.authorizationUrl);
    } else {
      await Linking.openURL(response.authorizationUrl);
    }
  } catch (error) {
    // Remove the pending flow if the authorisation redirect fails.
    await clearGoogle();
    throw error;
  }
}

// Restore and validate a previously initiated authentication flow.
export async function pendingGoogle(): Promise<GoogleFlow | null> {
  const value = await AsyncStorage.getItem(key);

  if (!value) return null;

  try {
    const flow = JSON.parse(value) as GoogleFlow;

    if (
      typeof flow.state !== "string" ||
      typeof flow.secret !== "string"
    ) {
      return null;
    }

    return {
      ...flow,
      destination: destinations.includes(flow.destination)
        ? flow.destination
        : "profile",
      mode: flow.mode === "register" ? "register" : "login",
    };
  } catch {
    return null;
  }
}

// Associate the callback receipt with the stored authentication flow.
export async function attachGoogleReceipt(
  flow: GoogleFlow,
  receipt: string,
) {
  const next = { ...flow, receipt };

  await AsyncStorage.setItem(key, JSON.stringify(next));

  return next;
}

// Clear locally stored authentication flow data.
export const clearGoogle = () => AsyncStorage.removeItem(key);

// Complete authentication, including profile completion or account linking.
export function completeGoogle(
  flow: GoogleFlow,
  data?: {
    profile?: Omit<GoogleIdentity, "email"> & {
      phone: string;
      address: string;
    };
    password?: string;
  },
) {
  return api<GoogleResult>(
    "/auth/google/complete",
    undefined,
    "POST",
    {
      state: flow.state,
      secret: flow.secret,
      receipt: flow.receipt,
      ...data,
    },
  );
}
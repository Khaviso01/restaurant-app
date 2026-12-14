import { Platform } from "react-native";

// Resolve the API base URL based on environment configuration and platform.
// Use localhost for web development and the Android emulator's host address.
export const apiBase =
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === "web"
    ? typeof window !== "undefined" &&
      ["8081", "8082"].includes(window.location.port)
      ? "http://localhost:3000"
      : ""
    : "http://10.0.2.2:3000");

// Centralised, type-safe API client for handling backend communication.
export async function api<T>(
  path: string,
  token?: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const response = await fetch(apiBase + "/api" + path, {
    method,
    headers: {
      "Content-Type": "application/json",

      // Include the Bearer token when authentication is required.
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },

    // Serialise request data only when a payload is provided.
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  });

  const result = await response.json();

  // Propagate backend error messages for consistent error handling.
  if (!response.ok) throw new Error(result.error || "Request failed.");

  return result as T;
}
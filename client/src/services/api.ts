import { Platform } from "react-native";

// The same API works from the hosted web app or a native Expo device.
export const apiBase =
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === "web"
    ? typeof window !== "undefined" &&
      ["8081", "8082"].includes(window.location.port)
      ? "http://localhost:3000"
      : ""
    : "http://10.0.2.2:3000");
// Use one typed request helper for API paths, authenticated calls and JSON bodies.
export async function api<T>(
  path: string,
  token?: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  // Attach the session bearer token only when a protected request requires it.
  const response = await fetch(apiBase + "/api" + path, {
    method,
    signal,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  });
  // Convert the server response into either typed data or a readable application error.
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed.");
  return result as T;
}

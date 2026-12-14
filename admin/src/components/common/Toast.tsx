import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Pressable, View } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Define supported notification types and the shared notification interface.
type ToastKind = "success" | "error" | "info";
type Notify = (message: string, kind?: ToastKind) => void;
const ToastContext = createContext<Notify>(() => {});

// Centralised notification provider that remains mounted across screens.
// Only one notification is displayed at a time, without decorative icons.
export function ToastProvider({ children }: React.PropsWithChildren) {
  const [toast, setToast] = useState<{
    message: string;
    kind: ToastKind;
  } | null>(null);

  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Dismiss the active notification and clear its scheduled timeout.
  const dismiss = useCallback(() => {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = null;
    setToast(null);
  }, []);

  // Replace existing notifications and restart the dismissal timer.
  const notify: Notify = useCallback(
    (message, kind = "success") => {
      if (timeout.current) clearTimeout(timeout.current);

      setToast({ message, kind });

      // Keep error messages visible longer to allow sufficient reading time.
      timeout.current = setTimeout(dismiss, kind === "error" ? 5000 : 3200);
    },
    [dismiss],
  );

  // Clean up pending timers when the provider unmounts.
  useEffect(
    () => () => {
      if (timeout.current) clearTimeout(timeout.current);
    },
    [],
  );

  return (
    <ToastContext.Provider value={notify}>
      {children}

      {/* Display notifications above screen content without blocking
          interactions outside the notification itself. */}
      {toast && (
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            top: 12,
            left: 12,
            right: 12,
            alignItems: "flex-start",
            zIndex: 999,
          }}
        >
          {/* Accessible notification container with consistent visual styling. */}
          <View
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={{
              width: "100%",
              maxWidth: 380,
              backgroundColor: "#fff",
              borderWidth: 1,
              borderColor: color.border,
              borderRadius: 12,
              padding: 14,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              shadowColor: "#000",
              shadowOpacity: 0.1,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 4 },
              elevation: 4,
            }}
          >
            <T
              weight="medium"
              style={{ flex: 1, fontSize: 13, lineHeight: 19 }}
            >
              {toast.message}
            </T>

            {/* Allow users to dismiss notifications before automatic expiry. */}
            <Pressable
              accessibilityLabel="Dismiss notification"
              accessibilityRole="button"
              onPress={dismiss}
              hitSlop={8}
            >
              <T style={{ color: color.muted, fontSize: 12 }}>Dismiss</T>
            </Pressable>
          </View>
        </View>
      )}
    </ToastContext.Provider>
  );
}

// Expose the shared notification function to components within the provider.
export function useToast() {
  return useContext(ToastContext);
}
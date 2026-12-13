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

// Define supported notification types and the notification function signature.
type ToastKind = "success" | "error" | "info";
type Notify = (message: string, kind?: ToastKind) => void;

// Provide global access to notifications through React Context.
const ToastContext = createContext<Notify>(() => {});

// Shared notification provider that remains mounted across screens.
// Display one notification at a time without stacking or decorative icons.
export function ToastProvider({ children }: React.PropsWithChildren) {
  // Store the currently active notification.
  const [toast, setToast] = useState<{
    message: string;
    kind: ToastKind;
  } | null>(null);

  // Retain the dismissal timer across component re-renders.
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clear the active timer and dismiss the current notification.
  const dismiss = useCallback(() => {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = null;
    setToast(null);
  }, []);

  // Replace the existing notification and reset its dismissal timer.
  const notify: Notify = useCallback(
    (message, kind = "success") => {
      if (timeout.current) clearTimeout(timeout.current);
      setToast({ message, kind });

      // Keep error messages visible longer to give users time to read them.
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

      {/* Display the notification overlay only when a toast is active. */}
      {toast && (
        <View
          // Allow interactions with underlying content outside the notification.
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
          <View
            // Announce notification messages to assistive technologies.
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

            {/* Allow users to dismiss notifications before the timer expires. */}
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

// Custom hook for triggering notifications from components within the provider.
export function useToast() {
  return useContext(ToastContext);
}
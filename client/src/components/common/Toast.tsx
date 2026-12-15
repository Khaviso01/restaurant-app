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

type ToastKind = "success" | "error" | "info";
type Notify = (message: string, kind?: ToastKind) => void;
const ToastContext = createContext<Notify>(() => {});

// A single notification host stays mounted across screens and resets its timer
// when another action finishes. No notification stack or decorative icons.
export function ToastProvider({ children }: React.PropsWithChildren) {
  const [toast, setToast] = useState<{
    message: string;
    kind: ToastKind;
  } | null>(null);
  // Store the active dismissal timer without triggering a render.
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Cancel the scheduled timeout when the toast is dismissed manually.
  const dismiss = useCallback(() => {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = null;
    setToast(null);
  }, []);
  // Replace the visible message and restart its display duration for a new action.
  const notify: Notify = useCallback(
    (message, kind = "success") => {
      if (timeout.current) clearTimeout(timeout.current);
      setToast({ message, kind });
      timeout.current = setTimeout(dismiss, kind === "error" ? 5000 : 3200);
    },
    [dismiss],
  );
  // Clear the timeout on unmount to avoid a stale update.
  useEffect(
    () => () => {
      if (timeout.current) clearTimeout(timeout.current);
    },
    [],
  );

  return (
    <ToastContext.Provider value={notify}>
      {children}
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

// Expose the notification function to any screen inside the shared provider.
export function useToast() {
  return useContext(ToastContext);
}

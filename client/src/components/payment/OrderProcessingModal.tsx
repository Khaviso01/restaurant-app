import { LockKeyhole } from "lucide-react-native";
import { ActivityIndicator, Modal, View } from "react-native";
import { color } from "../../theme/tokens";
import { money } from "../../utils/pricing";
import { T } from "../common/Typography";

// A focused, non-dismissible order state. The API decides success or failure.
export const orderAccent = color.ink;

export function OrderProcessingModal({
  visible,
  total,
  testPayment = false,
  paystack = false,
}: {
  visible: boolean;
  total: number;
  testPayment?: boolean;
  paystack?: boolean;
}) {
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={() => {}}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(12, 20, 24, .62)",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <View
          accessibilityViewIsModal
          style={{
            width: "100%",
            maxWidth: 400,
            backgroundColor: "#fff",
            borderRadius: 22,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: "#DBE4E7",
            shadowColor: "#000",
            shadowOpacity: 0.16,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 12 },
          }}
        >
          <View style={{ height: 4, backgroundColor: orderAccent }} />
          <View style={{ alignItems: "center", padding: 24, gap: 15 }}>
            <T weight="semi" style={{ fontSize: 32, letterSpacing: -1.2 }}>
              {money(total)}
            </T>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Placing order"
              style={{
                width: 74,
                height: 74,
                borderRadius: 37,
                borderWidth: 1,
                borderColor: "#DCEFF3",
                backgroundColor: "#F2F9FA",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <ActivityIndicator size="large" color={orderAccent} />
            </View>
            <T
              accessibilityRole="header"
              weight="display"
              style={{ fontSize: 27, letterSpacing: 0.5, textAlign: "center" }}
            >
              {paystack ? "Opening secure checkout" : "Placing your order"}
            </T>
            <T
              style={{
                color: color.muted,
                fontSize: 14,
                lineHeight: 21,
                textAlign: "center",
              }}
            >
              {paystack
                ? "We're preparing your secure Paystack payment. Please wait."
                : "We're confirming your order. Please don't close this screen."}
            </T>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                borderTopWidth: 1,
                borderColor: "#E5E8E9",
                paddingTop: 16,
                width: "100%",
              }}
            >
              <LockKeyhole size={14} color={orderAccent} />
              <T style={{ color: color.muted, fontSize: 12 }}>
                {paystack
                  ? testPayment
                    ? "Paystack test checkout · No charge"
                    : "Secured by Paystack"
                  : testPayment
                    ? "Test payment · No money charged"
                    : "Cash on delivery · Pay when it arrives"}
              </T>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

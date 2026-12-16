import { useLocalSearchParams } from "expo-router";
import { CreditCard, ShieldCheck } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Linking, Platform, View } from "react-native";
import { Button } from "../components/common/Button";
import { ErrorBox } from "../components/common/ErrorMessage";
import { LoadingState } from "../components/common/LoadingState";
import { T } from "../components/common/Typography";
import { useToast } from "../components/common/Toast";
import { api } from "../services/api";
import { resolvePayment } from "../services/paymentSession";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { Order, PaymentAttempt, User } from "../types/models";
import { Navigate } from "../types/navigation";
import { message } from "../utils/errors";
import { money } from "../utils/pricing";

// The gateway return never trusts browser parameters as proof of payment.
export function PaymentReturn({
  token,
  user,
  go,
  signIn,
  done,
}: {
  token: string;
  user: User | null;
  go: Navigate;
  signIn: (destination: string) => void;
  done: (order: Order) => void;
}) {
  const params = useLocalSearchParams<{ reference?: string }>();
  // Accept a single reference from the route, not a browser-reported payment result.
  const reference =
    typeof params.reference === "string" ? params.reference : "";
  const notify = useToast();
  const [attempt, setAttempt] = useState<PaymentAttempt | null>(null);
  const [busy, setBusy] = useState(!!user && !!reference);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  // Request server verification once at a time for the signed-in customer.
  const check = async () => {
    if (!user || !reference || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    // Release the verification screen if the backend takes too long to respond.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const result = await api<PaymentAttempt>(
        "/paystack/verify",
        token,
        "POST",
        { reference },
        controller.signal,
      );
      setAttempt(result);
      // Forget a failed payment reference without removing cart items.
      if (result.status === "failed")
        await resolvePayment(user.id, reference, false).catch(() => {});
      // Resolve only the matching cart snapshot when the server returns a paid order.
      if (result.status === "successful" && result.order) {
        await resolvePayment(user.id, reference, true).catch(() => {});
        notify("Payment verified. Your order is confirmed.");
        done(result.order);
      }
    } catch (e) {
      setError(message(e));
    } finally {
      clearTimeout(timeout);
      inFlight.current = false;
      setBusy(false);
    }
  };
  // Check the remembered payment as soon as the return route becomes active.
  useEffect(() => {
    check();
  }, [reference, token]);

  // Resume the same hosted checkout when an existing payment has not completed.
  const resume = async () => {
    if (!attempt?.authorizationUrl) return;
    try {
      if (Platform.OS === "web")
        window.location.assign(attempt.authorizationUrl);
      else await Linking.openURL(attempt.authorizationUrl);
    } catch (e) {
      setError(message(e));
    }
  };
  return (
    <View
      style={[
        s.container,
        s.section,
        { maxWidth: 510, flexGrow: 1, justifyContent: "center", gap: 18 },
      ]}
    >
      <View style={{ alignItems: "center", gap: 12 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: "#E4EAE1",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ShieldCheck size={30} color={color.green} />
        </View>
        <T
          accessibilityRole="header"
          weight="display"
          style={{ fontSize: 36, textAlign: "center", letterSpacing: 0.5 }}
        >
          {busy
            ? "Verifying your payment"
            : attempt?.status === "failed"
              ? "Payment not completed"
              : "Check your payment"}
        </T>
        <T style={{ color: color.muted, textAlign: "center", lineHeight: 22 }}>
          {busy
            ? "We’re checking the transaction directly with Paystack."
            : attempt?.status === "failed"
              ? "Your payment was not successful. Your cart is still saved. You can try again."
              : !user
                ? "Sign in to safely verify your transaction."
                : "Your order will only be placed once Paystack confirms the payment. Please don’t pay twice."}
        </T>
        {attempt && (
          <T weight="semi" style={{ fontSize: 22 }}>
            {money(attempt.total)}
          </T>
        )}
      </View>
      {busy ? (
        <LoadingState
          label="Checking payment…"
          detail="This may take a moment."
        />
      ) : (
        <>
          <ErrorBox
            message={
              error || (!reference ? "No payment reference was provided." : "")
            }
          />
          {!user ? (
            <Button
              label="Sign in"
              onPress={() =>
                signIn(
                  "payment-return?reference=" + encodeURIComponent(reference),
                )
              }
            />
          ) : attempt?.status !== "failed" && !!reference ? (
            <>
              <Button label="Check payment status" onPress={check} />
              {attempt?.authorizationUrl && (
                <Button
                  secondary
                  label="Resume Paystack checkout"
                  icon={<CreditCard size={17} color={color.ink} />}
                  onPress={resume}
                />
              )}
            </>
          ) : null}
          <Button
            secondary
            label="Return to checkout"
            onPress={() => go("checkout")}
          />
        </>
      )}
    </View>
  );
}

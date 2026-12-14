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

// Verify returning Paystack transactions through the backend
// without trusting browser parameters as proof of payment.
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
  // Extract the transaction reference from the gateway return route.
  const params = useLocalSearchParams<{ reference?: string }>();
  const reference =
    typeof params.reference === "string" ? params.reference : "";

  const notify = useToast();
  const [attempt, setAttempt] = useState<PaymentAttempt | null>(null);
  const [busy, setBusy] = useState(!!user && !!reference);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  // Verify the transaction while preventing concurrent verification requests.
  const check = async () => {
    if (!user || !reference || inFlight.current) return;

    inFlight.current = true;
    setBusy(true);
    setError("");

    // Abort the verification request if it exceeds 25 seconds.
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

      // Resolve failed payment sessions without confirming an order.
      if (result.status === "failed")
        await resolvePayment(user.id, reference, false).catch(() => {});

      // Complete the payment session only after successful verification
      // and receipt of a confirmed order from the backend.
      if (result.status === "successful" && result.order) {
        await resolvePayment(user.id, reference, true).catch(() => {});
        notify("Payment verified. Your order is confirmed.");
        done(result.order);
      }
    } catch (e) {
      setError(message(e));
    } finally {
      // Clear the timeout and release the verification lock.
      clearTimeout(timeout);
      inFlight.current = false;
      setBusy(false);
    }
  };

  // Automatically verify payment when the reference or token changes.
  useEffect(() => {
    check();
  }, [reference, token]);

  // Resume an existing Paystack checkout using platform-specific navigation.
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

        {/* Display contextual feedback based on the transaction status. */}
        <T
          weight="bold"
          style={{ fontSize: 29, textAlign: "center", letterSpacing: -1 }}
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

        {/* Display the transaction amount returned by the backend. */}
        {attempt && (
          <T weight="semi" style={{ fontSize: 22 }}>
            {money(attempt.total)}
          </T>
        )}
      </View>

      {/* Show verification progress or available payment recovery actions. */}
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

          {/* Preserve the transaction reference when redirecting to sign in. */}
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

              {/* Resume checkout when an existing authorisation URL is available. */}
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
import { Banknote, LockKeyhole, MapPin } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Linking, Platform, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { Summary } from "../components/cart/OrderSummary";
import { useToast } from "../components/common/Toast";
import { Choice } from "../components/common/Choice";
import { CardPicker } from "../components/payment/CardPicker";
import { Button } from "../components/common/Button";
import { CardBox } from "../components/common/Card";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Heading } from "../components/common/Heading";
import { Field } from "../components/common/Input";
import { Link } from "../components/common/Link";
import { T } from "../components/common/Typography";
import { OrderProcessingModal } from "../components/payment/OrderProcessingModal";
import { useLayout } from "../hooks/useLayout";
import { api } from "../services/api";
import {
  rememberedPayment,
  rememberPayment,
  resolvePayment,
} from "../services/paymentSession";
import { RootState } from "../store/index";
import { cartActions } from "../store/slices/cartSlice";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { Catalog, Order, PaymentAttempt, User } from "../types/models";
import { Navigate } from "../types/navigation";
import { message } from "../utils/errors";
import { uid } from "../utils/id";
import { lineTotal, money } from "../utils/pricing";

// Checkout screen supporting delivery details, multiple payment methods,
// order submission, and recovery of unfinished online payments.
export function Checkout({
  catalog,
  user,
  token,
  go,
  done,
}: {
  catalog: Catalog;
  user: User;
  token: string;
  go: Navigate;
  done: (o: Order) => void;
}) {
  const cart = useSelector((st: RootState) => st.cart),
    dispatch = useDispatch();
  const { wide } = useLayout();
  const notify = useToast();

  // Initialise delivery information and checkout interaction states.
  const [address, setAddress] = useState(user.address),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);

  // Prioritise Paystack when available, followed by test cards
  // and cash on delivery as alternative payment methods.
  const cards = catalog.cards || [];
  const [method, setMethod] = useState(
    catalog.paystack
      ? "paystack"
      : cards.length
        ? "test-card"
        : "cash-on-delivery",
  );

  // Restore the customer's preferred card when available.
  const [cardId, setCardId] = useState(
    cards.find((c) => c.id === user.cardId)?.id || cards[0]?.id || "",
  );

  const testPayment = cards.length > 0 && method === "test-card";
  const [requestId, setRequestId] = useState(uid);
  const online = !!catalog.paystack && method === "paystack";
  const [pending, setPending] = useState<PaymentAttempt | null>(null);
  const [checking, setChecking] = useState(!!catalog.paystack);

  // Recover unfinished payments after a refresh, app restart,
  // or return from the external Paystack checkout.
  useEffect(() => {
    if (!catalog.paystack) return;

    let active = true;

    api<PaymentAttempt | null>("/paystack/pending", token)
      .then(async (attempt) => {
        const remembered = await rememberedPayment(user.id);

        if (!active) return;

        setPending(attempt);

        // Verify a locally remembered payment when no pending attempt is returned.
        if (!attempt && remembered)
          go(
            "payment-return?reference=" +
              encodeURIComponent(remembered.reference),
          );
      })
      .catch((e) => {
        if (active) setError(message(e));
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    // Prevent state updates after the effect has been cleaned up.
    return () => {
      active = false;
    };
  }, [token, catalog.paystack?.mode]);

  // Open the hosted payment page using the appropriate platform mechanism.
  const openCheckout = async (url: string) => {
    if (Platform.OS === "web") window.location.assign(url);
    else await Linking.openURL(url);
  };

  const checkPayment = (attempt: PaymentAttempt) =>
    go("payment-return?reference=" + encodeURIComponent(attempt.reference));

  const submissionLock = useRef(false);

  // Calculate the order subtotal and applicable delivery fee.
  const subtotal = cart.reduce((s, l) => s + lineTotal(l), 0);
  const total = subtotal + (cart.length ? catalog.restaurant.deliveryFee : 0);

  // Prevent concurrent submissions and reuse the request ID when retrying.
  const submit = async () => {
    if (
      submissionLock.current ||
      (!pending && (!cart.length || !address.trim()))
    )
      return;

    submissionLock.current = true;
    setBusy(true);

    // Keep the processing feedback visible briefly for fast API responses.
    const minimumDisplay = new Promise<void>((resolve) =>
      setTimeout(resolve, 700),
    );

    setError("");

    // Abort stalled submission requests after 30 seconds.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    try {
      // Build the order payload with pricing, delivery information,
      // selected payment method, and meal customisations.
      const payload = {
        requestId,
        address,
        paymentMethod: testPayment ? "test-card" : "cash-on-delivery",
        ...(testPayment ? { cardId } : {}),
        expectedTotal: total,
        lines: cart.map((l) => ({
          foodId: l.food.id,
          selections: l.selections,
          quantity: l.quantity,
        })),
      };

      let order: Order;

      // Initialise or recover an existing Paystack payment attempt.
      if (online || pending) {
        const attempt = await api<PaymentAttempt>(
          "/paystack/initialize",
          token,
          "POST",
          payload,
          controller.signal,
        );

        await minimumDisplay;

        // Resolve failed payment attempts and prepare a new request ID.
        if (attempt.status === "failed") {
          await resolvePayment(user.id, attempt.reference, false);
          setPending(null);
          setRequestId(uid());
          setError("The previous payment did not complete. Please try again.");
          return;
        }

        // Persist the payment reference and cart snapshot for session recovery.
        if (attempt.requestId === requestId && !pending)
          await rememberPayment(user.id, attempt.reference, cart).catch(
            () => {},
          );

        // Complete an already confirmed order or redirect to hosted checkout.
        if (attempt.order) {
          await resolvePayment(user.id, attempt.reference, true);
          order = attempt.order;
        } else {
          setPending(attempt);

          if (attempt.authorizationUrl)
            await openCheckout(attempt.authorizationUrl);
          else
            notify(
              "Your payment is still pending. Check its status before retrying.",
            );

          return;
        }
      } else {
        // Submit cash-on-delivery and local test-card orders directly.
        order = await api<Order>(
          "/orders",
          token,
          "POST",
          payload,
          controller.signal,
        );
      }

      await minimumDisplay;

      // Clear the cart for successful non-Paystack orders.
      if (!online && !pending) dispatch(cartActions.clear());

      notify("Order placed successfully.");
      done(order);
    } catch (e) {
      await minimumDisplay;

      // Provide specific feedback when the submission request times out.
      const detail = controller.signal.aborted
        ? "We couldn't confirm your order. Check your connection and retry here."
        : message(e);

      setError(detail);

      if (online || pending) {
        // Recover potentially reserved payment references before another attempt.
        try {
          setPending(
            await api<PaymentAttempt | null>("/paystack/pending", token),
          );
        } catch {}
      }

      notify(detail, "error");
    } finally {
      // Release the submission lock and restore checkout interaction.
      clearTimeout(timeout);
      submissionLock.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={[s.container, s.section]}>
      <Heading
        title="Checkout"
        subtitle="Review your delivery details and confirm your feast."
      />

      {/* Adapt the checkout layout to desktop and mobile screen sizes. */}
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          gap: 16,
          alignItems: "flex-start",
        }}
      >
        <View
          style={{
            flex: wide ? 2 : undefined,
            width: wide ? undefined : "100%",
            gap: 14,
          }}
        >
          {/* Allow customers to customise the delivery address for this order. */}
          <CardBox>
            <View style={s.row}>
              <MapPin size={23} color={color.ink} />
              <T weight="semi" style={{ fontSize: 20 }}>
                Delivery details
              </T>
            </View>

            <T style={s.muted}>
              {user.name} {user.surname} · {user.phone}
            </T>

            <Field
              label="Drop-off address"
              value={address}
              onChangeText={setAddress}
              multiline
            />

            <T style={s.muted}>
              You can change the address for this order without changing your
              profile.
            </T>
          </CardBox>

          {/* Display payment options according to the catalogue configuration. */}
          <CardBox>
            <View style={s.row}>
              <Banknote size={24} color={color.ink} />
              <T weight="semi" style={{ fontSize: 20 }}>
                Payment
              </T>
            </View>

            {catalog.paystack ? (
              <>
                <Choice
                  label="Card payment · Paystack"
                  selected={online}
                  onPress={() => setMethod("paystack")}
                />

                <Choice
                  label="Cash on delivery"
                  selected={!online}
                  onPress={() => setMethod("cash-on-delivery")}
                />

                {/* Explain the distinction between test and live payments. */}
                {online && (
                  <T style={s.muted}>
                    {catalog.paystack.mode === "test"
                      ? "Paystack test mode. Use a test card at secure checkout; no money is charged."
                      : "Enter your card securely on Paystack. We never store your card number or CVV."}
                  </T>
                )}
              </>
            ) : cards.length ? (
              <>
                <Choice
                  label="Test card (no charge)"
                  selected={testPayment}
                  onPress={() => setMethod("test-card")}
                />

                <Choice
                  label="Cash on delivery"
                  selected={!testPayment}
                  onPress={() => setMethod("cash-on-delivery")}
                />

                {/* Show the local card picker only for test-card payments. */}
                {testPayment && (
                  <CardPicker
                    cards={cards}
                    cardId={cardId}
                    onSelect={setCardId}
                  />
                )}
              </>
            ) : (
              <T weight="medium">Cash on delivery</T>
            )}

            {!testPayment && !online && (
              <T style={s.muted}>
                Pay for your order when it arrives. No online payment is
                required.
              </T>
            )}
          </CardBox>
        </View>

        {/* Present the order breakdown, pricing, and payment actions. */}
        <View
          style={{
            flex: wide ? 1 : undefined,
            width: wide ? undefined : "100%",
            gap: 12,
          }}
        >
          <Summary
            subtotal={subtotal}
            fee={cart.length ? catalog.restaurant.deliveryFee : 0}
          >
            {cart.map((l) => (
              <T key={l.id} style={s.muted}>
                {l.quantity} × {l.food.name}
              </T>
            ))}

            <ErrorBox message={error} />

            {/* Prioritise resolving pending payments before accepting new orders. */}
            {pending ? (
              <View style={{ gap: 9 }}>
                <T weight="semi">Payment awaiting confirmation</T>

                <T style={s.muted}>
                  Your original checkout for {money(pending.total)} is still
                  open. Complete or verify it before placing another order.
                </T>

                <Button
                  label={
                    pending.authorizationUrl
                      ? "Resume secure checkout"
                      : "Retry opening Paystack"
                  }
                  loading={busy}
                  onPress={() =>
                    pending.authorizationUrl
                      ? openCheckout(pending.authorizationUrl).catch((e) =>
                          setError(message(e)),
                        )
                      : submit()
                  }
                />

                <Button
                  label="Check payment status"
                  secondary
                  disabled={busy}
                  onPress={() => checkPayment(pending)}
                />
              </View>
            ) : (
              <>
                {/* Enable checkout once payment recovery and required details are ready. */}
                <Button
                  label={
                    busy
                      ? "Preparing checkout…"
                      : (online ? "Pay with Paystack · " : "Place order · ") +
                        money(total)
                  }
                  disabled={checking || !cart.length || !address.trim()}
                  loading={busy}
                  onPress={submit}
                  icon={<LockKeyhole size={16} color="#fff" />}
                />

                <T
                  style={{
                    fontSize: 12,
                    color: color.muted,
                    textAlign: "center",
                  }}
                >
                  {online
                    ? "You’ll be redirected to Paystack’s secure checkout."
                    : testPayment
                      ? "Test order only. No money will be charged."
                      : "Payment is due on delivery."}
                </T>
              </>
            )}

            <Link label="Return to cart" onPress={() => go("cart")} />
          </Summary>
        </View>
      </View>

      {/* Display processing feedback using the active payment method and total. */}
      <OrderProcessingModal
        visible={busy}
        total={pending?.total ?? total}
        testPayment={
          testPayment ||
          (catalog.paystack?.mode === "test" && (online || !!pending))
        }
        paystack={online || !!pending}
      />
    </View>
  );
}
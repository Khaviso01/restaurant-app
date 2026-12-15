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

// Render checkout screen with typed properties.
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
  const [address, setAddress] = useState(user.address),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  // Paystack handles card entry; cash on delivery always remains available.
  const cards = catalog.cards || [];
  const [method, setMethod] = useState(
    catalog.paystack
      ? "paystack"
      : cards.length
        ? "test-card"
        : "cash-on-delivery",
  );
  const [cardId, setCardId] = useState(
    cards.find((c) => c.id === user.cardId)?.id || cards[0]?.id || "",
  );
  const testPayment = cards.length > 0 && method === "test-card";
  const [requestId, setRequestId] = useState(uid);
  const online = !!catalog.paystack && method === "paystack";
  const [pending, setPending] = useState<PaymentAttempt | null>(null);
  const [checking, setChecking] = useState(!!catalog.paystack);
  // Recover an unfinished payment even after a refresh, app restart or return from Paystack.
  useEffect(() => {
    if (!catalog.paystack) return;
    let active = true;
    api<PaymentAttempt | null>("/paystack/pending", token)
      .then(async (attempt) => {
        const remembered = await rememberedPayment(user.id);
        if (!active) return;
        setPending(attempt);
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
    return () => {
      active = false;
    };
  }, [token, catalog.paystack?.mode]);
  const openCheckout = async (url: string) => {
    if (Platform.OS === "web") window.location.assign(url);
    else await Linking.openURL(url);
  };
  const checkPayment = (attempt: PaymentAttempt) =>
    go("payment-return?reference=" + encodeURIComponent(attempt.reference));
  const submissionLock = useRef(false);
  const subtotal = cart.reduce((s, l) => s + lineTotal(l), 0);
  const total = subtotal + (cart.length ? catalog.restaurant.deliveryFee : 0);
  // Keep one submission in flight and reuse the request ID if the network fails.
  const submit = async () => {
    if (
      submissionLock.current ||
      (!pending && (!cart.length || !address.trim()))
    )
      return;
    submissionLock.current = true;
    setBusy(true);
    // Allow the meaningful processing state to render even if the API responds immediately.
    const minimumDisplay = new Promise<void>((resolve) =>
      setTimeout(resolve, 700),
    );
    setError("");
    // A stalled connection should not leave the processing overlay locked forever.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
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
      if (online || pending) {
        const attempt = await api<PaymentAttempt>(
          "/paystack/initialize",
          token,
          "POST",
          payload,
          controller.signal,
        );
        await minimumDisplay;
        if (attempt.status === "failed") {
          await resolvePayment(user.id, attempt.reference, false);
          setPending(null);
          setRequestId(uid());
          setError("The previous payment did not complete. Please try again.");
          return;
        }
        if (attempt.requestId === requestId && !pending)
          await rememberPayment(user.id, attempt.reference, cart).catch(
            () => {},
          );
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
        order = await api<Order>(
          "/orders",
          token,
          "POST",
          payload,
          controller.signal,
        );
      }
      await minimumDisplay;
      if (!online && !pending) dispatch(cartActions.clear());
      notify("Order placed successfully.");
      done(order);
    } catch (e) {
      await minimumDisplay;
      const detail = controller.signal.aborted
        ? "We couldn't confirm your order. Check your connection and retry here."
        : message(e);
      setError(detail);
      if (online || pending) {
        // A timeout may have reserved a reference. Recover it without starting another payment.
        try {
          setPending(
            await api<PaymentAttempt | null>("/paystack/pending", token),
          );
        } catch {}
      }
      notify(detail, "error");
    } finally {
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

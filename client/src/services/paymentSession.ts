import AsyncStorage from "@react-native-async-storage/async-storage";
import { store } from "../store";
import { cartActions } from "../store/slices/cartSlice";
import { CartLine } from "../types/models";

// Namespace each remembered checkout by customer ID to avoid cross-account recovery.
const key = (userId: string) => "feasts.paystack." + userId;
type PendingCheckout = { reference: string; lines: CartLine[] };

// Retain the reference through browser redirects and native app restarts.
export async function rememberedPayment(
  userId: string,
): Promise<PendingCheckout | null> {
  try {
    // Read the saved checkout defensively in case local storage is unavailable.
    const saved = await AsyncStorage.getItem(key(userId));
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}
// Save both the gateway reference and the exact cart snapshot before redirecting.
export async function rememberPayment(
  userId: string,
  reference: string,
  lines: CartLine[],
) {
  await AsyncStorage.setItem(key(userId), JSON.stringify({ reference, lines }));
}
// Remove only unchanged items from this checkout. A repeated callback must never clear a new cart.
export async function resolvePayment(
  userId: string,
  reference: string,
  paid: boolean,
) {
  // Ignore unrelated or repeated callbacks once their remembered checkout is gone.
  const saved = await rememberedPayment(userId);
  if (!saved || saved.reference !== reference) return;
  await AsyncStorage.removeItem(key(userId));
  // Leave the basket intact when verification confirms an unsuccessful payment.
  if (paid) {
    const current = store.getState().cart;
    // Index the original lines by ID and full serialized contents.
    const purchased = new Map(
      saved.lines.map((line) => [line.id, JSON.stringify(line)]),
    );
    // Remove only lines that still match the purchased snapshot.
    store.dispatch(
      cartActions.restore(
        current.filter(
          (line) => purchased.get(line.id) !== JSON.stringify(line),
        ),
      ),
    );
  }
}

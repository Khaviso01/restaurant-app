import AsyncStorage from "@react-native-async-storage/async-storage";
import { store } from "./index";
import { cartActions } from "./slices/cartSlice";

// Restore the cart from local storage and persist subsequent Redux changes.
export async function restoreCart() {
  try {
    // Read the previous cart snapshot before subscribing to future changes.
    const value = await AsyncStorage.getItem("feasts.cart");
    if (value) store.dispatch(cartActions.restore(JSON.parse(value)));
  } catch {}
  // Persist subsequent basket edits so restarting the app restores the cart.
  store.subscribe(() => {
    AsyncStorage.setItem(
      "feasts.cart",
      JSON.stringify(store.getState().cart),
    ).catch(() => {});
  });
}

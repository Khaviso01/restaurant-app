import AsyncStorage from "@react-native-async-storage/async-storage";
import { store } from "./index";
import { cartActions } from "./slices/cartSlice";

// Shared persistence logic.
export async function restoreCart() {
  try {
    const value = await AsyncStorage.getItem("feasts.cart");
    if (value) store.dispatch(cartActions.restore(JSON.parse(value)));
  } catch {}
  store.subscribe(() => {
    AsyncStorage.setItem(
      "feasts.cart",
      JSON.stringify(store.getState().cart),
    ).catch(() => {});
  });
}

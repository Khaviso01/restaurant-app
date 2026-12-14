import { useToast } from "../components/common/Toast";
import { store } from "../store";
import { cartActions } from "../store/slices/cartSlice";
import { Food } from "../types/models";
import { uid } from "../utils/id";
import { defaultSelections, sameSelections } from "../utils/selections";

// Add the standard meal without navigating or changing existing customisations.
export function useQuickAdd() {
  const notify = useToast();
  return (food: Food) => {
    const selections = defaultSelections(food);
    if (
      !food.available ||
      food.groups.some((group) => selections[group.id].length < group.min)
    ) {
      notify("This meal is currently unavailable.", "error");
      return;
    }

    // Read the latest Redux state so rapid taps increase the quantity reliably.
    const cart = store.getState().cart;
    const matching = cart.find(
      (line) =>
        line.food.id === food.id &&
        line.quantity < 99 &&
        sameSelections(line.selections, selections),
    );
    if (matching) {
      store.dispatch(
        cartActions.update({
          ...matching,
          food,
          selections,
          quantity: matching.quantity + 1,
        }),
      );
    } else {
      if (cart.length >= 100) {
        notify("Your cart is full. Remove some items and try again.", "error");
        return;
      }
      store.dispatch(
        cartActions.add({ id: uid(), food, selections, quantity: 1 }),
      );
    }
    notify("Added to your cart.");
  };
}

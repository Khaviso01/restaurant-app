import { ArrowRight } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { CartItem } from "../components/cart/CartItem";
import { Summary } from "../components/cart/OrderSummary";
import { useToast } from "../components/common/Toast";
import { Button } from "../components/common/Button";
import { CardBox } from "../components/common/Card";
import { Empty } from "../components/common/EmptyState";
import { Heading } from "../components/common/Heading";
import { Link } from "../components/common/Link";
import { T } from "../components/common/Typography";
import { useLayout } from "../hooks/useLayout";
import { RootState } from "../store/index";
import { cartActions } from "../store/slices/cartSlice";
import { s } from "../theme/styles";
import { CartLine, Catalog, Food } from "../types/models";
import { Navigate } from "../types/navigation";
import { lineTotal } from "../utils/pricing";

// Shopping cart screen supporting item management, order summaries,
// and navigation to checkout.
export function Cart({
  catalog,
  go,
  edit,
  checkout,
}: {
  catalog: Catalog;
  go: Navigate;
  edit: (f: Food, l: CartLine) => void;
  checkout: () => void;
}) {
  // Access the shared Redux cart state and dispatch cart operations.
  const dispatch = useDispatch();
  const notify = useToast();
  const cart = useSelector((st: RootState) => st.cart);
  const { wide } = useLayout();

  // Track whether the clear-cart confirmation is visible.
  const [confirm, setConfirm] = useState(false);

  // Calculate the total meal quantity and subtotal, including customisations.
  const quantity = cart.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = cart.reduce((s, l) => s + lineTotal(l), 0);

  return (
    <View style={[s.container, s.section, { gap: 16 }]}>
      <Heading
        title="Shopping cart"
        subtitle={
          quantity + " meal" + (quantity === 1 ? "" : "s") + " in your cart"
        }
      />

      {/* Display an empty state with navigation back to the menu. */}
      {!cart.length ? (
        <Empty
          title="Your cart is empty"
          detail="Something delicious is waiting for you."
          action={<Button label="Explore menu" onPress={() => go("menu")} />}
        />
      ) : (
        // Arrange cart items and the order summary responsively.
        <View
          style={{
            flexDirection: wide ? "row" : "column",
            gap: 18,
            alignItems: "flex-start",
          }}
        >
          <View
            style={{
              flex: wide ? 2 : undefined,
              width: wide ? undefined : "100%",
              gap: 12,
            }}
          >
            {/* Render cart items with quantity, editing, and removal controls. */}
            {cart.map((l) => (
              <CartItem
                key={l.id}
                l={l}
                onQuantity={(nextQuantity) => {
                  dispatch(
                    cartActions.quantity({ id: l.id, quantity: nextQuantity }),
                  );
                  notify("Cart quantity updated.");
                }}
                // Prefer current catalogue data when editing an existing item.
                onEdit={() =>
                  edit(
                    catalog.menu.find((f) => f.id === l.food.id) || l.food,
                    l,
                  )
                }
                onRemove={() => {
                  dispatch(cartActions.remove(l.id));
                  notify("Item removed from cart.");
                }}
              />
            ))}

            {/* Require confirmation before removing all cart items. */}
            {confirm ? (
              <CardBox>
                <T weight="semi">Remove all items from the cart?</T>
                <View style={s.row}>
                  <Button
                    label="Cancel"
                    secondary
                    onPress={() => setConfirm(false)}
                  />
                  <Button
                    label="Clear cart"
                    onPress={() => {
                      dispatch(cartActions.clear());
                      setConfirm(false);
                      notify("Cart cleared.");
                    }}
                  />
                </View>
              </CardBox>
            ) : (
              <Link label="Clear cart" onPress={() => setConfirm(true)} />
            )}
          </View>

          {/* Display the calculated subtotal, delivery fee, and checkout actions. */}
          <View
            style={{
              flex: wide ? 1 : undefined,
              width: wide ? undefined : "100%",
            }}
          >
            <Summary subtotal={subtotal} fee={catalog.restaurant.deliveryFee}>
              <Button
                label="Continue to checkout"
                onPress={checkout}
                icon={<ArrowRight color="white" size={16} />}
              />
              <Link label="Continue shopping" onPress={() => go("menu")} />
            </Summary>
          </View>
        </View>
      )}
    </View>
  );
}
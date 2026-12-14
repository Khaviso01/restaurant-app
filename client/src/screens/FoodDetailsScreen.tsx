import { Clock, ShoppingBag } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { useDispatch } from "react-redux";
import { useToast } from "../components/common/Toast";
import { Button } from "../components/common/Button";
import { CardBox } from "../components/common/Card";
import { Heading } from "../components/common/Heading";
import { Link } from "../components/common/Link";
import { Stepper } from "../components/common/QuantityStepper";
import { T } from "../components/common/Typography";
import { ImageFood } from "../components/food/FoodImage";
import { ModifierSelector } from "../components/food/ModifierSelector";
import { useLayout } from "../hooks/useLayout";
import { cartActions } from "../store/slices/cartSlice";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { CartLine, Food, Selections } from "../types/models";
import { Navigate } from "../types/navigation";
import { uid } from "../utils/id";
import { money, unitPrice } from "../utils/pricing";
import { defaultSelections } from "../utils/selections";

// Food details screen supporting meal customisation,
// quantity selection, and existing cart item editing.
export function FoodDetails({
  food,
  line,
  go,
}: {
  food: Food;
  line: CartLine | null;
  go: Navigate;
}) {
  const dispatch = useDispatch();
  const notify = useToast();
  const { wide } = useLayout();

  // Initialise default modifiers or restore selections from an existing cart item.
  const [selections, setSelections] = useState<Selections>(() =>
    defaultSelections(food, line?.selections),
  );
  const [qty, setQty] = useState(line?.quantity || 1);

  // Validate food availability and required modifier selection limits.
  const isValid =
    food.available &&
    food.groups.every(
      (g) =>
        (selections[g.id]?.length || 0) >= g.min &&
        (selections[g.id]?.length || 0) <= g.max,
    );

  // Handle modifier selection and deselection without exceeding group limits.
  const toggle = (groupId: string, id: string, max: number) => {
    setSelections((old) => {
      const current = old[groupId] || [];

      return {
        ...old,
        [groupId]: current.includes(id)
          ? current.filter((x) => x !== id)
          : max === 1
            ? [id]
            : current.length < max
              ? [...current, id]
              : current,
      };
    });
  };

  // Add a new meal or update an existing cart item while preserving its ID.
  const save = () => {
    const next = { id: line?.id || uid(), food, selections, quantity: qty };

    dispatch(line ? cartActions.update(next) : cartActions.add(next));
    notify(line ? "Cart updated." : "Added to your cart.");
    go("cart");
  };

  return (
    <View style={[s.container, s.section, { gap: 18 }]}>
      {/* Return to the appropriate screen based on the current operation. */}
      <Link
        label={line ? "Back to cart" : "Back to menu"}
        onPress={() => go(line ? "cart" : "menu")}
      />

      {/* Adapt the food details and customisation layout to screen size. */}
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          alignItems: "flex-start",
          gap: 24,
        }}
      >
        {/* Display the food image, base price, and meal information. */}
        <View
          style={{
            flex: wide ? 1 : undefined,
            width: wide ? undefined : "100%",
            gap: 15,
          }}
        >
          <ImageFood food={food.image} style={{ aspectRatio: 1.15 }} />

          <T weight="semi" style={{ fontSize: 38, letterSpacing: -2 }}>
            {food.name}
          </T>

          <T weight="semi" style={{ fontSize: 23 }}>
            {money(food.price)}
          </T>

          <T style={s.muted}>{food.description}</T>

          <View style={s.row}>
            <Clock size={16} color={color.muted} />
            <T style={s.muted}>Prepared fresh to order</T>
          </View>
        </View>

        {/* Meal customisation panel with modifier and quantity controls. */}
        <View
          style={{
            flex: wide ? 1 : undefined,
            width: wide ? undefined : "100%",
            gap: 14,
          }}
        >
          <CardBox>
            <Heading
              title="Make it yours"
              subtitle="Customise your meal just the way you like it."
            />

            {/* Dynamically render the available modifier groups. */}
            {food.groups.map((g) => (
              <ModifierSelector
                key={g.id}
                g={g}
                selections={selections}
                toggle={toggle}
              />
            ))}

            <View style={s.line} />

            <View style={[s.row, { justifyContent: "space-between" }]}>
              <T weight="semi">Quantity</T>
              <Stepper value={qty} onChange={setQty} />
            </View>

            {/* Calculate the total price from selected modifiers and quantity.
                Prevent submission until all selection requirements are met. */}
            <Button
              disabled={!isValid}
              label={
                (line ? "Update cart" : "Add to cart") +
                " · " +
                money(unitPrice(food, selections) * qty)
              }
              onPress={save}
              icon={<ShoppingBag color="white" size={18} />}
            />

            {!isValid && (
              <T style={{ color: color.red }}>Select all required options.</T>
            )}
          </CardBox>
        </View>
      </View>
    </View>
  );
}
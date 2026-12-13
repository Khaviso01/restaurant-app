import { Minus, Plus } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable quantity stepper with increment and decrement controls.
// Restrict quantity changes to a minimum of 1 and a maximum of 99.
export function Stepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <View style={s.stepper}>
      {/* Decrease quantity and disable the button at the minimum limit. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        disabled={value <= 1}
        onPress={() => onChange(value - 1)}
        style={s.stepButton}
      >
        <Minus size={16} color={value <= 1 ? "#aaa" : color.ink} />
      </Pressable>

      {/* Display the current quantity. */}
      <T weight="semi">{value}</T>

      {/* Increase quantity and prevent exceeding the maximum limit. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        disabled={value >= 99}
        onPress={() => onChange(value + 1)}
        style={s.stepButton}
      >
        <Plus size={16} color={color.ink} />
      </Pressable>
    </View>
  );
}
import { Minus, Plus } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Quantity controls delegate changes to the parent and respect the supported limits.
export function Stepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <View style={s.stepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        disabled={value <= 1}
        onPress={() => onChange(value - 1)}
        style={s.stepButton}
      >
        <Minus size={16} color={value <= 1 ? "#aaa" : color.ink} />
      </Pressable>
      <T weight="semi">{value}</T>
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

import { Check } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Selectable option with accessible checked state and an optional price or detail.
export function Choice({
  label,
  detail,
  selected,
  onPress,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      // Expose the selected state to both native accessibility and web assistive tools.
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onPress}
      style={[
        s.choice,
        selected && { borderColor: color.ink, backgroundColor: "#F7F6F3" },
      ]}
    >
      <View
        style={[
          s.check,
          selected && { backgroundColor: color.ink, borderColor: color.ink },
        ]}
      >
        {selected && <Check color="white" size={13} />}
      </View>
      <T style={{ flex: 1 }}>{label}</T>
      {detail && (
        <T weight="medium" style={{ color: color.muted }}>
          {detail}
        </T>
      )}
    </Pressable>
  );
}

import { Check } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable selectable option with a checkbox, label, and optional detail.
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

      // Expose the selected state to native and web assistive technologies.
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onPress}

      // Highlight the choice when selected.
      style={[
        s.choice,
        selected && { borderColor: color.ink, backgroundColor: "#F7F6F3" },
      ]}
    >
      {/* Update the checkbox appearance based on its selection state. */}
      <View
        style={[
          s.check,
          selected && { backgroundColor: color.ink, borderColor: color.ink },
        ]}
      >
        {selected && <Check color="white" size={13} />}
      </View>

      <T style={{ flex: 1 }}>{label}</T>

      {/* Display additional information, such as pricing, when provided. */}
      {detail && (
        <T weight="medium" style={{ color: color.muted }}>
          {detail}
        </T>
      )}
    </Pressable>
  );
}
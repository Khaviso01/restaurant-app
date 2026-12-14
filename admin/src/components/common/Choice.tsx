import { Check } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable checkbox component supporting selection states,
// optional detail labels, and accessible interactions.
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
      accessibilityState={{ checked: selected }}
      onPress={onPress}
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

      {/* Display additional information when a detail label is provided. */}
      {detail && (
        <T weight="medium" style={{ color: color.muted }}>
          {detail}
        </T>
      )}
    </Pressable>
  );
}
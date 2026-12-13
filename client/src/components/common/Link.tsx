import { ArrowUpRight } from "lucide-react-native";
import { Pressable } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable link component for navigation and lightweight actions.
export function Link({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}

      // Align the link label and arrow icon horizontally.
      style={{
        paddingVertical: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
      }}
    >
      <T weight="medium">{label}</T>

      {/* Provide a visual indicator for navigation or further action. */}
      <ArrowUpRight size={15} color={color.ink} />
    </Pressable>
  );
}
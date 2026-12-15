import { ArrowUpRight } from "lucide-react-native";
import { Pressable } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Render link with typed properties.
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
      style={{
        paddingVertical: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
      }}
    >
      <T weight="medium">{label}</T>
      <ArrowUpRight size={15} color={color.ink} />
    </Pressable>
  );
}

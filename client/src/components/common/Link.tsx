import { Pressable } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Text-only navigation action with an optional display font.
export function Link({
  label,
  onPress,
  display = false,
  textColor = color.ink,
}: {
  label: string;
  onPress: () => void;
  display?: boolean;
  textColor?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        { paddingVertical: 8, flexDirection: "row", alignItems: "center" },
        pressed && { opacity: 0.7 },
      ]}
    >
      <T
        weight={display ? "display" : "medium"}
        style={{
          color: textColor,
          fontSize: display ? 20 : 14,
          letterSpacing: display ? 0.5 : 0,
        }}
      >
        {label}
      </T>
    </Pressable>
  );
}

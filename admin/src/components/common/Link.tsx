import { ReactNode } from "react";
import { Pressable } from "react-native";
import { T } from "./Typography";

// Reusable text-based admin action with optional icon support.
export function Link({
  label,
  onPress,
  icon,
}: {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        {
          paddingVertical: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
        },
        // Provide visual feedback during user interaction.
        pressed && { opacity: 0.7 },
      ]}
    >
      {/* Maintain consistent typography across administrative actions. */}
      <T weight="medium">{label}</T>

      {/* Render an icon only when explicitly provided. */}
      {icon}
    </Pressable>
  );
}
import React from "react";
import { Pressable, ViewStyle } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable button supporting primary and secondary variants,
// disabled states, optional icons, and custom styling.
export function Button({
  label,
  onPress,
  secondary = false,
  disabled = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      // Apply variant styling and visual feedback for interaction states.
      style={({ pressed }) => [
        s.button,
        secondary && s.secondary,
        disabled && { opacity: 0.45 },
        pressed && { opacity: 0.75 },
        style,
      ]}
    >
      {/* Adjust the label colour according to the button variant. */}
      <T
        weight="medium"
        style={{
          color: secondary ? color.ink : "#fff",
          fontSize: 14,
          textAlign: "center",
        }}
      >
        {label}
      </T>

      {/* Render an optional icon alongside the button label. */}
      {icon}
    </Pressable>
  );
}
import React from "react";
import { Pressable, ViewStyle } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable action button with primary and secondary styling, disabled feedback and optional content.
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
      style={({ pressed }) => [
        // Compose the base button with its state and caller-provided style overrides.
        s.button,
        secondary && s.secondary,
        disabled && { opacity: 0.45 },
        pressed && { opacity: 0.75 },
        style,
      ]}
    >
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
      {icon}
    </Pressable>
  );
}

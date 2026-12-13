import React from "react";
import { ActivityIndicator, Pressable, ViewStyle } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable button with configurable styling, icons, and interaction states.
export function Button({
  label,
  onPress,
  secondary = false,
  disabled = false,
  loading = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}

      // Communicate interaction states to assistive technologies.
      accessibilityState={{ disabled: disabled || loading, busy: loading }}

      // Prevent interactions while disabled or loading.
      disabled={disabled || loading}
      onPress={onPress}

      // Apply conditional styling and allow custom style overrides.
      style={({ pressed }) => [
        s.button,
        secondary && s.secondary,
        disabled && !loading && { opacity: 0.45 },
        pressed && { opacity: 0.75 },
        style,
      ]}
    >
      {/* Adjust text colour based on the button variant. */}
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

      {/* Replace the optional icon with a spinner during loading. */}
      {loading ? (
        <ActivityIndicator
          size="small"
          color={secondary ? color.ink : "#fff"}
        />
      ) : (
        icon
      )}
    </Pressable>
  );
}
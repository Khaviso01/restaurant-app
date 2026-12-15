import React from "react";
import { ActivityIndicator, Pressable, ViewStyle } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable action button prevents repeat presses while loading and supports optional icons.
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
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        // Compose the base button with its state and caller-provided style overrides.
        s.button,
        secondary && s.secondary,
        disabled && !loading && { opacity: 0.45 },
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

import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ViewStyle,
} from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable button supporting visual variants, loading states and display typography.
export function Button({
  label,
  onPress,
  secondary = false,
  disabled = false,
  loading = false,
  display = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  loading?: boolean;
  display?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        disabled: disabled || loading,
        busy: loading,
      }}
      // Prevent repeated interactions while an operation is in progress.
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        secondary && s.secondary,
        disabled && !loading && { opacity: 0.45 },
        pressed && { opacity: 0.75 },
        style,
      ]}
    >
      {/* Apply typography and text colours according to the button variant. */}
      <T
        weight={display ? "display" : "medium"}
        style={{
          color: secondary ? color.ink : "#fff",
          fontSize: display ? 18 : 14,
          letterSpacing: display ? 0.5 : 0,
          textAlign: "center",
        }}
      >
        {label}
      </T>

      {/* Replace the optional icon with a loading indicator during processing. */}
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
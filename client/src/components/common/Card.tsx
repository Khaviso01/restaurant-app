import React from "react";
import { View, ViewStyle } from "react-native";
import { s } from "../../theme/styles";

// Reusable card container for displaying content with consistent styling.
export function CardBox({
  children,
  style,
}: React.PropsWithChildren<{ style?: ViewStyle }>) {
  // Combine shared card styles with optional custom style overrides.
  return <View style={[s.card, style]}>{children}</View>;
}

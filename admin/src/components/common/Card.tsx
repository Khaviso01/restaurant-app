import React from "react";
import { View, ViewStyle } from "react-native";
import { s } from "../../theme/styles";

// Render card with typed properties.
export function CardBox({
  children,
  style,
}: React.PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[s.card, style]}>{children}</View>;
}

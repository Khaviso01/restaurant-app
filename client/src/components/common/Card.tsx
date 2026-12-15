import React from "react";
import { View, ViewStyle } from "react-native";
import { s } from "../../theme/styles";

// Shared card container keeps spacing and rounded surfaces consistent.
export function CardBox({
  children,
  style,
}: React.PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[s.card, style]}>{children}</View>;
}

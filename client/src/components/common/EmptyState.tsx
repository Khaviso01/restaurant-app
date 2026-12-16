import { ShoppingBag } from "lucide-react-native";
import React from "react";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { CardBox } from "./Card";
import { T } from "./Typography";

// Show a helpful empty state when there is no data to display.
export function Empty({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: React.ReactNode;
}) {
  return (
    <CardBox style={{ padding: 36, alignItems: "center", gap: 12 }}>
      <ShoppingBag size={34} color={color.muted} />
      <T accessibilityRole="header" weight="display" style={{ fontSize: 26, textAlign: "center" }}>
        {title}
      </T>
      <T style={[s.muted, { textAlign: "center" }]}>{detail}</T>
      {action}
    </CardBox>
  );
}

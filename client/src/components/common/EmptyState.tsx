import { ShoppingBag } from "lucide-react-native";
import React from "react";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { CardBox } from "./Card";
import { T } from "./Typography";

// Reusable empty state component with an icon, descriptive message,
// and optional action to guide users when no content is available.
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
    // Centre the empty state content within a shared card container.
    <CardBox style={{ padding: 36, alignItems: "center", gap: 12 }}>
      <ShoppingBag size={34} color={color.muted} />

      {/* Display the empty state heading and supporting message. */}
      <T weight="semi" style={{ fontSize: 22, textAlign: "center" }}>
        {title}
      </T>
      <T style={[s.muted, { textAlign: "center" }]}>{detail}</T>

      {/* Render an optional action, such as a button to browse the menu. */}
      {action}
    </CardBox>
  );
}
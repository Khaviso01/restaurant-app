import React from "react";
import { View } from "react-native";
import { s } from "../../theme/styles";
import { T } from "./Typography";

// Reusable section heading with a title, optional subtitle, and action.
export function Heading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={{ gap: 8, marginBottom: 20 }}>
      {/* Arrange the title and action horizontally, allowing wrapping
          on smaller screens to prevent layout overflow. */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <T
          weight="semi"
          style={{ fontSize: 30, letterSpacing: -1.4, flexShrink: 1 }}
        >
          {title}
        </T>

        {/* Render an optional action alongside the heading. */}
        {action}
      </View>

      {/* Display supporting text only when a subtitle is provided. */}
      {subtitle && <T style={s.muted}>{subtitle}</T>}
    </View>
  );
}
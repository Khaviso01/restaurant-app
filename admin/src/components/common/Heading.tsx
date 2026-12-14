import React from "react";
import { View } from "react-native";
import { s } from "../../theme/styles";
import { T } from "./Typography";

// Reusable section heading with an optional subtitle and action component.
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
      {/* Allow the title and action to wrap on smaller screens. */}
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

        {/* Render an optional navigation link or action button. */}
        {action}
      </View>

      {/* Display supporting text only when a subtitle is provided. */}
      {subtitle && <T style={s.muted}>{subtitle}</T>}
    </View>
  );
}
import React from "react";
import { View } from "react-native";
import { s } from "../../theme/styles";
import { T } from "./Typography";

// Render client section headings in Bebas Neue by default.
export function Heading({
  title,
  subtitle,
  action,
  display = true,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  display?: boolean;
}) {
  return (
    <View style={{ gap: 8, marginBottom: 20 }}>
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
          accessibilityRole="header"
          weight={display ? "display" : "semi"}
          style={{
            fontSize: display ? 36 : 30,
            letterSpacing: display ? 0.5 : -1.4,
            flexShrink: 1,
          }}
        >
          {title}
        </T>
        {action}
      </View>
      {subtitle && <T style={s.muted}>{subtitle}</T>}
    </View>
  );
}

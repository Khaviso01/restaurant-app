import React from "react";
import { View } from "react-native";
import { s } from "../../theme/styles";
import { T } from "./Typography";

// Shared section heading: title, optional description, and optional action.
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
        {action}
      </View>
      {subtitle && <T style={s.muted}>{subtitle}</T>}
    </View>
  );
}

import { ShoppingBag } from "lucide-react-native";
import React from "react";
import { StyleSheet, View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable empty state with consistent typography and a transparent background.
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
    <View style={styles.container}>
      <ShoppingBag size={34} color={color.muted} />

      {/* Use display typography for accessible empty state headings. */}
      <T
        accessibilityRole="header"
        weight="display"
        style={styles.title}
      >
        {title}
      </T>

      <T style={[s.muted, { textAlign: "center" }]}>
        {detail}
      </T>

      {/* Render an optional action based on the current screen. */}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  // Blend into the page background while retaining a subtle container border.
  container: {
    backgroundColor: "transparent",
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 22,
  },

  title: {
    fontSize: 26,
    textAlign: "center",
  },
});
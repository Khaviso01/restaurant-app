import { StyleSheet } from "react-native";
import { color, font } from "./tokens";

// Centralised stylesheet for maintaining consistent layouts,
// typography, spacing, and component styling across the application.
export const s = StyleSheet.create({
  // Shared page layout and content spacing.
  container: { width: "100%", maxWidth: 1200, alignSelf: "center" },
  section: { paddingHorizontal: 24, paddingVertical: 32 },

  // Primary and secondary button variants.
  button: {
    backgroundColor: color.ink,
    borderRadius: 999,
    paddingVertical: 13,
    paddingHorizontal: 20,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
  },
  secondary: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: color.ink,
  },

  // Consistent input styling using shared typography and colour tokens.
  input: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: "#fff",
    fontFamily: font.regular,
    fontSize: 14,
    color: color.ink,
  },

  // Reusable card containers for general content and food items.
  card: {
    padding: 20,
    borderColor: color.border,
    borderWidth: 1,
    borderRadius: 22,
    backgroundColor: "#fff",
    gap: 14,
  },
  foodCard: {
    backgroundColor: "#fff",
    borderColor: color.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 7,
    overflow: "hidden",
    flex: 1,
  },

  // Secondary text styling for descriptions and supporting information.
  muted: { color: color.muted, lineHeight: 21 },

  // Quantity stepper container and increment/decrement controls.
  stepper: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stepButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },

  // Selection controls for checkboxes and food customisation options.
  choice: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    padding: 13,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 12,
  },
  check: {
    width: 21,
    height: 21,
    borderRadius: 7,
    borderColor: "#AAA",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  // Shared layout utilities, content dividers, and page backgrounds.
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  line: { height: 1, backgroundColor: color.border },
  page: { flex: 1, backgroundColor: color.canvas },
});
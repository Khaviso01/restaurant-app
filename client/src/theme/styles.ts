import { StyleSheet } from "react-native";
import { color, font } from "./tokens";

// Shared component styles maintain consistent spacing, controls and responsive containers.
export const s = StyleSheet.create({
  // Limit content width while keeping it centered on larger screens.
  container: { width: "100%", maxWidth: 1200, alignSelf: "center" },
  section: { paddingHorizontal: 24, paddingVertical: 32 },
  // Use a consistent minimum touch target and rounded action shape.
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
  // Preserve the button dimensions while switching to an outlined variant.
  secondary: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: color.ink,
  },
  // Apply the common font, spacing and border treatment to form fields.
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
  // Use the shared surface treatment for grouped information.
  card: {
    padding: 20,
    borderColor: color.border,
    borderWidth: 1,
    borderRadius: 22,
    backgroundColor: "#fff",
    gap: 14,
  },
  // Borderless food cards retain the existing image inset and rounded corners.
  foodCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 8,
    overflow: "hidden",
  },
  muted: { color: color.muted, lineHeight: 21 },
  // Arrange quantity controls horizontally within one compact pill.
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
  // Align selectable options with their text labels and check indicators.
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
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  line: { height: 1, backgroundColor: color.border },
  // Keep the application background consistent across screens.
  page: { flex: 1, backgroundColor: color.canvas },
});

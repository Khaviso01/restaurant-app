import { Text, TextProps } from "react-native";
import { color, font } from "../../theme/tokens";

// Reusable typography component that maintains consistent font styling
// and colours throughout the application.
export function T({
  style,
  weight = "regular",
  ...props
}: TextProps & { weight?: keyof typeof font }) {
  return (
    <Text
      // Forward standard React Native text properties.
      {...props}

      // Apply theme-based typography with optional custom style overrides.
      style={[
        { fontFamily: font[weight], color: color.ink, fontSize: 14 },
        style,
      ]}
    />
  );
}
import { Text, TextProps } from "react-native";
import { color, font } from "../../theme/tokens";

// Reusable typography component that maintains consistent
// font families, colours, and text sizing across the application.
export function T({
  style,
  weight = "regular",
  ...props
}: TextProps & { weight?: keyof typeof font }) {
  return (
    <Text
      {...props}
      style={[
        // Apply the selected font weight and default theme styling.
        { fontFamily: font[weight], color: color.ink, fontSize: 14 },

        // Allow custom styles to override the default typography.
        style,
      ]}
    />
  );
}
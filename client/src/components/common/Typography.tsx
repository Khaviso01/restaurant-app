import { Text, TextProps } from "react-native";
import { color, font } from "../../theme/tokens";

// Render typography with typed properties.
export function T({
  style,
  weight = "regular",
  ...props
}: TextProps & { weight?: keyof typeof font }) {
  return (
    <Text
      {...props}
      style={[
        { fontFamily: font[weight], color: color.ink, fontSize: 14 },
        style,
      ]}
    />
  );
}

import { Text, TextProps } from "react-native";
import { color, font } from "../../theme/tokens";

// Interface for supported typography variants and native text properties.
interface TypographyProps extends TextProps {
  weight?: keyof typeof font;
}

// Render text using the selected shared font family.
export function T({
  style,
  weight = "regular",
  ...props
}: TypographyProps) {
  return (
    <Text
      {...props}
      style={[
        {
          fontFamily: font[weight],
          color: color.ink,
          fontSize: 14,
        },
        style,
      ]}
    />
  );
}
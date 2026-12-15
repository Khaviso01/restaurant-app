import { Image } from "react-native";

// Display the restaurant's custom logo across the application.
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Image
      source={require("../../../assets/feasts-at-k-logo.png")}
      accessibilityLabel="Feasts at K"
      resizeMode="contain"
      style={{
        width: 150,
        height: 42,
        tintColor: light ? "#FFFFFF" : undefined,
      }}
    />
  );
}
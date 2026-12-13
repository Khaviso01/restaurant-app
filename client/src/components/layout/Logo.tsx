import { Utensils } from "lucide-react-native";
import { View } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "../common/Typography";

// Render logo with typed properties.
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 11,
          backgroundColor: light ? "white" : color.ink,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Utensils size={18} color={light ? color.ink : "white"} />
      </View>
      <T
        weight="bold"
        style={{
          fontSize: 18,
          letterSpacing: -0.9,
          color: light ? "white" : color.ink,
        }}
      >
        feasts at k.
      </T>
    </View>
  );
}

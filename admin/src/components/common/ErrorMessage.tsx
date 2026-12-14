import { CircleAlert } from "lucide-react-native";
import { View } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable error message component with a dismissible alert style.
export function ErrorBox({ message }: { message: string }) {
  return message ? (
    <View
      accessibilityRole="alert"
      style={{
        backgroundColor: "#FCE9E8",
        borderRadius: 10,
        padding: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
      }}
    >
      <CircleAlert size={18} color={color.red} />
      <T style={{ color: color.red, flex: 1 }}>{message}</T>
    </View>
  ) : null;
}

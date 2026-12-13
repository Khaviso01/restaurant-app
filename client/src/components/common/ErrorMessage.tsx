import { CircleAlert } from "lucide-react-native";
import { View } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable error component for displaying accessible feedback to users.
export function ErrorBox({ message }: { message: string }) {
  // Only render the error container when a message is provided.
  return message ? (
    <View
      // Identify the error message as an alert for assistive technologies.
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
      {/* Display the error icon and message using consistent error colours. */}
      <CircleAlert size={18} color={color.red} />
      <T style={{ color: color.red, flex: 1 }}>{message}</T>
    </View>
  ) : null;
}
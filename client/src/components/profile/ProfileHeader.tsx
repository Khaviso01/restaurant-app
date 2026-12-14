import { ArrowLeft } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "../common/Typography";

// Reusable profile header with a centred title and back navigation.
export function ProfileHeader({
  title,
  back,
  disabled = false,
}: {
  title: string;
  back: () => void;
  disabled?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 8,
      }}
    >
      {/* Provide accessible back navigation with optional disabled state. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={back}
        style={{
          width: 40,
          height: 40,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ArrowLeft size={22} color={color.ink} />
      </Pressable>

      {/* Display the title of the current profile screen. */}
      <T
        weight="semi"
        style={{
          fontSize: 18,
          letterSpacing: -0.4,
          flex: 1,
          textAlign: "center",
        }}
      >
        {title}
      </T>

      {/* Balance the back button width to keep the title centred. */}
      <View style={{ width: 40 }} />
    </View>
  );
}
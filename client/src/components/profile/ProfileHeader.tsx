import { ArrowLeft } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "../common/Typography";

// Centered title and back affordance are shared between the two profile screens.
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
      <T accessibilityRole="header" weight="display" style={{ fontSize: 24, letterSpacing: 0.5, flex: 1, textAlign: "center" }}>
        {title}
      </T>
      <View style={{ width: 40 }} />
    </View>
  );
}

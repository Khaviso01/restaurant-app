import { View } from "react-native";
import { T } from "../common/Typography";
import { color } from "../../theme/tokens";
import { User } from "../../types/models";

// Reusable personalised profile avatar using customer initials
// without requiring a profile photo upload.
export function ProfileAvatar({
  user,
  size = 84,
}: {
  user: User;
  size?: number;
}) {
  // Extract and capitalise the first letters of the customer's name and surname.
  const initials = (user.name.charAt(0) + user.surname.charAt(0)).toUpperCase();

  return (
    <View
      accessibilityLabel="Profile avatar"
      style={{
        // Maintain a circular avatar regardless of the supplied size.
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color.ink,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {/* Scale the initials proportionally to the avatar dimensions. */}
      <T
        weight="semi"
        style={{ fontSize: size * 0.32, color: "#fff", letterSpacing: -1 }}
      >
        {initials}
      </T>
    </View>
  );
}
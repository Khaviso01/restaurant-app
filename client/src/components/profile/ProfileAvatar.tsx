import { View } from "react-native";
import { T } from "../common/Typography";
import { color } from "../../theme/tokens";
import { User } from "../../types/models";

// Initials provide a personalised avatar without requiring a photo upload.
export function ProfileAvatar({
  user,
  size = 84,
}: {
  user: User;
  size?: number;
}) {
  const initials = (user.name.charAt(0) + user.surname.charAt(0)).toUpperCase();
  return (
    <View
      accessibilityLabel="Profile avatar"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color.ink,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <T
        weight="semi"
        style={{ fontSize: size * 0.32, color: "#fff", letterSpacing: -1 }}
      >
        {initials}
      </T>
    </View>
  );
}

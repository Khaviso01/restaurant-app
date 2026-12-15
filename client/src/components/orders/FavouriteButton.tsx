import { Heart } from "lucide-react-native";
import { Pressable } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "../common/Typography";

// A filled heart identifies an order already saved to the customer's profile.
export function FavouriteButton({
  saved,
  disabled,
  onPress,
}: {
  saved: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const label = saved ? "Remove from favourites" : "Add to favourites";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: saved, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        flexDirection: "row",
        gap: 8,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: color.border,
        borderRadius: 999,
        opacity: pressed || disabled ? 0.55 : 1,
      })}
    >
      <Heart size={18} color={color.ink} fill={saved ? color.ink : "none"} />
      <T weight="medium" style={{ fontSize: 13 }}>
        {label}
      </T>
    </Pressable>
  );
}

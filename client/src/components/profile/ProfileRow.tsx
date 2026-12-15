import { ChevronRight } from "lucide-react-native";
import { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "../common/Typography";

// A reusable settings row makes the profile overview easy to scan.
export function ProfileRow({
  icon,
  label,
  detail,
  onPress,
  danger = false,
  compact = false,
  active = false,
  disabled = false,
}: {
  icon: ReactNode;
  label: string;
  detail?: string;
  onPress: () => void;
  danger?: boolean;
  compact?: boolean;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: compact ? 10 : 12,
        alignItems: "center",
        paddingVertical: compact ? 11 : 10,
        paddingHorizontal: compact ? 10 : 4,
        borderRadius: 10,
        backgroundColor: active ? color.canvas : "transparent",
        opacity: pressed || disabled ? 0.65 : 1,
      })}
    >
      <View
        style={{
          width: compact ? 24 : 40,
          height: compact ? 24 : 40,
          borderRadius: 12,
          backgroundColor: compact
            ? "transparent"
            : danger
              ? "#FBEFEE"
              : color.canvas,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <T
          weight={active ? "semi" : "medium"}
          style={{ color: danger ? color.red : color.ink, fontSize: compact ? 13 : 14 }}
        >
          {label}
        </T>
        {detail ? (
          <T numberOfLines={1} style={{ color: color.muted, fontSize: 12 }}>
            {detail}
          </T>
        ) : null}
      </View>
      {!compact && (
        <ChevronRight size={17} color={danger ? color.red : color.muted} />
      )}
    </Pressable>
  );
}

import { ChevronRight } from "lucide-react-native";
import { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { color } from "../../theme/tokens";
import { T } from "../common/Typography";

// Reusable profile settings row supporting navigation, active states,
// compact layouts, and destructive actions.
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
    // Expose selection and disabled states to assistive technologies.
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

        // Highlight the active section and provide interaction feedback.
        backgroundColor: active ? color.canvas : "transparent",
        opacity: pressed || disabled ? 0.65 : 1,
      })}
    >
      {/* Adapt the icon container to compact and destructive action variants. */}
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

      {/* Display the primary label with styling based on the row state. */}
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <T
          weight={active ? "semi" : "medium"}
          style={{
            color: danger ? color.red : color.ink,
            fontSize: compact ? 13 : 14,
          }}
        >
          {label}
        </T>

        {/* Render optional supporting information on a single line. */}
        {detail ? (
          <T numberOfLines={1} style={{ color: color.muted, fontSize: 12 }}>
            {detail}
          </T>
        ) : null}
      </View>

      {/* Show the navigation indicator only in non-compact layouts. */}
      {!compact && (
        <ChevronRight size={17} color={danger ? color.red : color.muted} />
      )}
    </Pressable>
  );
}
import {
  Heart,
  LogOut,
  MapPin,
  ShoppingBag,
  UserRound,
} from "lucide-react-native";
import { View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { User } from "../../types/models";
import { Navigate } from "../../types/navigation";
import { T } from "../common/Typography";
import { AccountSection } from "./accountSections";
import { ProfileAvatar } from "./ProfileAvatar";
import { ProfileRow } from "./ProfileRow";

// Shared account navigation component for the desktop sidebar
// and mobile profile workspace.
export function AccountSidebar({
  user,
  section,
  select,
  go,
  logout,
  compact,
  busy,
}: {
  user: User;
  section: AccountSection;
  select: (section: AccountSection) => void;
  go: Navigate;
  logout: () => void;
  compact: boolean;
  busy: boolean;
}) {
  // Adapt navigation icon sizes to the current layout variant.
  const iconSize = compact ? 19 : 21;

  return (
    <View style={{ gap: compact ? 18 : 14 }}>
      {/* Display the customer's profile avatar and personal information. */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: compact ? 6 : 4,
          paddingVertical: 8,
        }}
      >
        <ProfileAvatar user={user} size={compact ? 48 : 62} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <T
            weight="semi"
            numberOfLines={2}
            style={{ fontSize: compact ? 15 : 19, letterSpacing: -0.4 }}
          >
            {user.name} {user.surname}
          </T>

          {/* Hide supplementary profile information in compact mode. */}
          {!compact && (
            <T style={{ color: color.muted, fontSize: 12 }} numberOfLines={2}>
              {user.email}
            </T>
          )}
        </View>
      </View>

      <View style={s.line} />

      {/* Account settings navigation with active section indicators.
          Disable interactions while an account operation is in progress. */}
      <View style={{ gap: 5 }}>
        <ProfileRow
          icon={<UserRound size={iconSize} color={color.ink} />}
          label="Personal information"
          detail={compact ? undefined : "Name, contact number and email"}
          active={compact && section === "personal"}
          compact={compact}
          disabled={busy}
          onPress={() => select("personal")}
        />
        <ProfileRow
          icon={<MapPin size={iconSize} color={color.ink} />}
          label="Delivery address"
          detail={
            compact ? undefined : user.address || "Set your default address"
          }
          active={compact && section === "delivery"}
          compact={compact}
          disabled={busy}
          onPress={() => select("delivery")}
        />
      </View>

      <View style={s.line} />

      {/* Provide direct navigation to previous orders and saved favourites. */}
      <View style={{ gap: 5 }}>
        <ProfileRow
          icon={<ShoppingBag size={iconSize} color={color.ink} />}
          label="Order history"
          detail={compact ? undefined : "View your previous orders"}
          compact={compact}
          disabled={busy}
          onPress={() => go("orders")}
        />
        <ProfileRow
          icon={<Heart size={iconSize} color={color.ink} />}
          label="Favourites"
          detail={compact ? undefined : "Saved orders to enjoy again"}
          compact={compact}
          disabled={busy}
          onPress={() => go("favourites")}
        />
      </View>

      <View style={s.line} />

      {/* Separate the sign-out action using destructive action styling. */}
      <ProfileRow
        icon={<LogOut size={iconSize} color={color.red} />}
        label="Sign out"
        onPress={logout}
        compact={compact}
        disabled={busy}
        danger
      />
    </View>
  );
}
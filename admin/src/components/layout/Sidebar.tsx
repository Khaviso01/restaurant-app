import {
  BarChart3,
  LayoutDashboard,
  Menu as MenuIcon,
  Settings,
  ShoppingBag,
  Utensils,
} from "lucide-react-native";
import React from "react";
import { Pressable, View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { User } from "../../types/models";
import { Link } from "../common/Link";
import { T } from "../common/Typography";
import { Logo } from "./Logo";

// Define admin navigation destinations and their corresponding icons.
export const tabs = [
  { id: "Overview", Icon: LayoutDashboard },
  { id: "Orders", Icon: ShoppingBag },
  { id: "Food menu", Icon: Utensils },
  { id: "Analytics", Icon: BarChart3 },
  { id: "Restaurant", Icon: Settings },
];

// Provide responsive navigation across the restaurant administration screens.
export function Sidebar({
  wide,
  open,
  setOpen,
  page,
  navigate,
  client,
  logout,
  user,
}: {
  wide: boolean;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  page: string;
  navigate: (p: string) => void;
  client: () => void;
  logout: () => void;
  user: User;
}) {
  return (
    <>
      {/* Display a compact navigation header on smaller screens. */}
      {!wide && (
        <View
          style={[
            s.row,
            {
              padding: 15,
              backgroundColor: "#fff",
              borderBottomWidth: 1,
              borderColor: color.border,
              justifyContent: "space-between",
            },
          ]}
        >
          <Logo />

          <Pressable
            accessibilityLabel="Admin navigation"
            onPress={() => setOpen((v) => !v)}
          >
            <MenuIcon size={26} color={color.ink} />
          </Pressable>
        </View>
      )}

      {/* Keep navigation visible on desktop and toggle it on smaller screens. */}
      {(wide || open) && (
        <View
          style={{
            width: wide ? 235 : undefined,
            backgroundColor: "#fff",
            padding: 18,
            borderRightWidth: wide ? 1 : 0,
            borderBottomWidth: wide ? 0 : 1,
            borderColor: color.border,
            gap: 20,
          }}
        >
          {wide && <Logo />}

          {/* Generate navigation items and highlight the active page. */}
          {tabs.map(({ id, Icon }) => (
            <Pressable
              accessibilityRole="button"
              key={id}
              onPress={() => navigate(id)}
              style={{
                backgroundColor: page === id ? color.ink : "transparent",
                padding: 12,
                borderRadius: 10,
                flexDirection: "row",
                alignItems: "center",
                gap: 11,
              }}
            >
              <Icon size={18} color={page === id ? "white" : color.muted} />
              <T
                weight="medium"
                style={{ color: page === id ? "white" : color.ink }}
              >
                {id}
              </T>
            </Pressable>
          ))}

          {/* Position account actions at the bottom of the desktop sidebar. */}
          {wide && <View style={{ flex: 1 }} />}

          {/* Provide customer app access, sign-out, and admin account details. */}
          <View style={{ gap: 8 }}>
            <Link label="Customer app" onPress={client} />
            <Link label="Sign out" onPress={logout} />
            <T style={{ fontSize: 12, color: color.muted }}>{user.email}</T>
          </View>
        </View>
      )}
    </>
  );
}
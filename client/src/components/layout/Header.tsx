import { Menu as MenuIcon, Search, ShoppingBag } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { User } from "../../types/models";
import { Navigate } from "../../types/navigation";
import { Button } from "../common/Button";
import { Link } from "../common/Link";
import { T } from "../common/Typography";
import { Logo } from "./Logo";

// Primary navigation stays the same on desktop and mobile.
const navItems = ["Home", "Menu"];

// Header icon controls and cart count share a consistent visual treatment.
export const styles = StyleSheet.create({
  iconButton: {
    height: 40,
    width: 40,
    backgroundColor: "#fff",
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  count: {
    position: "absolute",
    top: -4,
    right: -3,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 3,
    borderRadius: 10,
    backgroundColor: color.ink,
    justifyContent: "center",
    alignItems: "center",
  },
});

export function Header({
  page,
  count,
  user,
  go,
  navigate,
  menu,
  requireUser,
}: {
  page: string;
  count: number;
  user: User | null;
  go: Navigate;
  navigate: Navigate;
  menu: (cat?: string) => void;
  requireUser: Navigate;
}) {
  const { wide } = useLayout();
  // Track the mobile menu separately from the permanently visible desktop navigation.
  const [mobileNav, setMobileNav] = useState(false);
  return (
    <View
      style={{
        backgroundColor: color.canvas,
        borderBottomWidth: 1,
        borderColor: color.border,
        paddingHorizontal: wide ? 30 : 16,
        paddingVertical: 14,
      }}
    >
      <View style={[s.container, s.row, { justifyContent: "space-between" }]}>
        <Pressable
          accessibilityLabel="Feasts at K home"
          onPress={() => go("home")}
        >
          <Logo />
        </Pressable>
        {wide ? (
          <View style={[s.row, { gap: 27 }]}>
            {navItems.map((n) => (
              <Pressable
                key={n}
                onPress={() => {
                  setMobileNav(false);
                  navigate(n.toLowerCase());
                }}
              >
                <T
                  weight={page === n.toLowerCase() ? "semi" : "regular"}
                  style={{
                    color: page === n.toLowerCase() ? color.ink : color.muted,
                  }}
                >
                  {n}
                </T>
              </Pressable>
            ))}
          </View>
        ) : null}
        <View style={s.row}>
          <Pressable
            accessibilityLabel="Search menu"
            onPress={() => menu()}
            style={styles.iconButton}
          >
            <Search size={19} color={color.ink} />
          </Pressable>
          <Pressable
            accessibilityLabel={"Cart, " + count + " items"}
            onPress={() => go("cart")}
            style={styles.iconButton}
          >
            <ShoppingBag size={19} color={color.ink} />
            {count > 0 && (
              <View style={styles.count}>
                <T style={{ color: "white", fontSize: 10 }}>{count}</T>
              </View>
            )}
          </Pressable>
          {wide ? (
            <Button
              label={user ? "My account" : "Sign in"}
              onPress={() => requireUser("profile")}
            />
          ) : (
            <Pressable
              accessibilityLabel="Open navigation"
              onPress={() => setMobileNav((v) => !v)}
              style={styles.iconButton}
            >
              <MenuIcon size={20} color={color.ink} />
            </Pressable>
          )}
        </View>
      </View>
      {mobileNav && !wide && (
        <View style={{ paddingTop: 12, gap: 8 }}>
          {navItems.map((n) => (
            <Link
              key={n}
              label={n}
              onPress={() => {
                setMobileNav(false);
                navigate(n.toLowerCase());
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}

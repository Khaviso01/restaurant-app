import { House, ShoppingBag, UserRound, Utensils } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { color } from "../../theme/tokens";
import { Navigate } from "../../types/navigation";
import { T } from "../common/Typography";

// Mobile navigation exposes core customer actions and the current cart count.
export function BottomNavigation({
  page,
  count,
  navigate,
}: {
  page: string;
  count: number;
  navigate: Navigate;
}) {
  const nav = [
    { name: "Home", id: "home", Icon: House },
    { name: "Menu", id: "menu", Icon: Utensils },
    { name: "Cart", id: "cart", Icon: ShoppingBag },
    { name: "Profile", id: "profile", Icon: UserRound },
  ];
  return (
    <View
      style={{
        backgroundColor: "#fff",
        borderTopWidth: 1,
        borderColor: color.border,
        flexDirection: "row",
        justifyContent: "space-around",
        paddingVertical: 10,
      }}
    >
      {nav.map(({ id, name, Icon }) => (
        <Pressable
          key={id}
          accessibilityLabel={name}
          onPress={() => navigate(id)}
          style={{ alignItems: "center", gap: 4, paddingHorizontal: 10 }}
        >
          <Icon size={21} color={page === id ? color.ink : color.muted} />
          <T
            weight={page === id ? "semi" : "regular"}
            style={{
              fontSize: 11,
              color: page === id ? color.ink : color.muted,
            }}
          >
            {name}
            {id === "cart" && count ? " · " + count : ""}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

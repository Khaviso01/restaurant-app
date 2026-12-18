import { House, ShoppingBag, UserRound, Utensils } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { color } from "../../theme/tokens";
import { Navigate } from "../../types/navigation";
import { T } from "../common/Typography";

// Mobile customer navigation with a dynamic cart quantity badge.
export function BottomNavigation({
  page,
  count,
  navigate,
}: {
  page: string;
  count: number;
  navigate: Navigate;
}) {
  // Define the primary navigation destinations and their corresponding icons.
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
      {/* Render navigation controls with accessible labels and selection states. */}
      {nav.map(({ id, name, Icon }) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          accessibilityLabel={
            id === "cart" && count > 0
              ? `Cart, ${count} items`
              : name
          }
          accessibilityState={{ selected: page === id }}
          onPress={() => navigate(id)}
          style={{
            alignItems: "center",
            gap: 4,
            paddingHorizontal: 10,
          }}
        >
          <View style={{ position: "relative" }}>
            <Icon
              size={21}
              color={page === id ? color.ink : color.muted}
            />

            {/* Display the cart badge only when items are present. */}
            {id === "cart" && count > 0 && (
              <View
                style={{
                  position: "absolute",
                  top: -6,
                  right: -9,
                  minWidth: 16,
                  height: 16,
                  paddingHorizontal: 3,
                  borderRadius: 8,
                  backgroundColor: color.ink,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <T
                  weight="semi"
                  style={{
                    fontSize: 9,
                    lineHeight: 12,
                    color: "#fff",
                    textAlign: "center",
                  }}
                >
                  {/* Cap the displayed quantity to maintain compact badge sizing. */}
                  {count > 99 ? "99+" : count}
                </T>
              </View>
            )}
          </View>

          {/* Highlight the active destination using typography and theme colours. */}
          <T
            weight={page === id ? "semi" : "regular"}
            style={{
              fontSize: 11,
              color: page === id ? color.ink : color.muted,
            }}
          >
            {name}
          </T>
        </Pressable>
      ))}
    </View>
  );
}
import { House, ShoppingBag, UserRound, Utensils } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { color } from "../../theme/tokens";
import { Navigate } from "../../types/navigation";
import { T } from "../common/Typography";

// Bottom navigation component that allows users to switch
// between the Home, Menu, Cart, and Profile screens.
export function BottomNavigation({
  page,
  count,
  navigate,
}: {
  page: string;       // Identifies the currently active page.
  count: number;      // Represents the number of items in the cart.
  navigate: Navigate; // Function responsible for navigating between screens.
}) {
  // Define the navigation items with their display names,
  // unique page identifiers, and corresponding icons.
  const nav = [
    { name: "Home", id: "home", Icon: House },
    { name: "Menu", id: "menu", Icon: Utensils },
    { name: "Cart", id: "cart", Icon: ShoppingBag },
    { name: "Profile", id: "profile", Icon: UserRound },
  ];

  return (
    // Main container for the bottom navigation bar.
    <View
      style={{
        backgroundColor: "#fff",

        // Add a top border to separate navigation from page content.
        borderTopWidth: 1,
        borderColor: color.border,

        // Arrange navigation items horizontally.
        flexDirection: "row",

        // Distribute navigation items evenly across the available width.
        justifyContent: "space-around",

        // Add vertical spacing inside the navigation bar.
        paddingVertical: 10,
      }}
    >
      {/* Dynamically render each navigation item from the nav array. */}
      {nav.map(({ id, name, Icon }) => (
        <Pressable
          // Provide a unique key for efficient React list rendering.
          key={id}

          // Provide a descriptive label for screen readers.
          accessibilityLabel={name}

          // Navigate to the selected screen when the user presses a tab.
          onPress={() => navigate(id)}

          // Center the icon and label while maintaining consistent spacing.
          style={{
            alignItems: "center",
            gap: 4,
            paddingHorizontal: 10,
          }}
        >
          {/* Display the icon associated with the navigation item.
              Highlight the icon when its page is currently active. */}
          <Icon
            size={21}
            color={page === id ? color.ink : color.muted}
          />

          {/* Display the navigation label using the shared
              typography component. */}
          <T
            // Use semi-bold text for the active tab
            // and regular text for inactive tabs.
            weight={page === id ? "semi" : "regular"}
            style={{
              fontSize: 11,

              // Highlight the active tab using the primary text color.
              // Inactive tabs use a muted color.
              color: page === id ? color.ink : color.muted,
            }}
          >
            {/* Display the navigation item's name. */}
            {name}

            {/* Display the cart item count only on the Cart tab
                when the count is not zero.
                Example: Cart · 3 */}
            {id === "cart" && count ? " · " + count : ""}
          </T>
        </Pressable>
      ))}
    </View>
  );
}
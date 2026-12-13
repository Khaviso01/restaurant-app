import { Utensils } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { categoryIcons } from "../../constants/categories";
import { useLayout } from "../../hooks/useLayout";
import { color } from "../../theme/tokens";
import { Catalog } from "../../types/models";
import { Heading } from "../common/Heading";
import { Link } from "../common/Link";
import { T } from "../common/Typography";

// Display dynamically generated food categories in a responsive layout.
export function CategorySection({
  catalog,
  menu,
}: {
  catalog: Catalog;
  menu: (c?: string) => void;
}) {
  // Retrieve responsive layout breakpoints.
  const { wide, tablet } = useLayout();

  // Extract unique categories from the menu without hardcoding category names.
  const cats = [...new Set(catalog.menu.map((f) => f.category))];

  return (
    <View>
      <Heading
        title="Browse by food type"
        action={<Link label="See full menu" onPress={() => menu()} />}
      />

      {/* Arrange category cards in a flexible, wrapping grid. */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {cats.map((c) => {
          // Use the category-specific icon or fall back to a generic food icon.
          const Icon = categoryIcons[c] || Utensils;

          return (
            <Pressable
              key={c}

              // Open the menu filtered by the selected category.
              onPress={() => menu(c)}
              style={{
                // Adjust card width for desktop, tablet, and mobile screens.
                width: wide ? "15.7%" : tablet ? "30%" : "47%",
                backgroundColor: "#fff",
                borderRadius: 18,
                alignItems: "center",
                paddingVertical: 20,
                gap: 10,
                flexGrow: 1,
              }}
            >
              <View
                style={{
                  backgroundColor: color.canvas,
                  borderRadius: 30,
                  padding: 12,
                }}
              >
                <Icon color={color.ink} size={21} />
              </View>

              <T weight="medium">{c}</T>

              {/* Calculate the number of menu items in each category dynamically. */}
              <T style={{ fontSize: 11, color: color.muted }}>
                {catalog.menu.filter((f) => f.category === c).length} available
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
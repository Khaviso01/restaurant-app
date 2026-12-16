import { Utensils } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import { categoryIcons } from "../../constants/categories";
import { useLayout } from "../../hooks/useLayout";
import { Catalog } from "../../types/models";
import { Link } from "../common/Link";
import { T } from "../common/Typography";

const cream = "#FFF5E6";
const mutedCream = "#E3D9CD";

// Keep the category grid inside the shared photographic background.
export function CategorySection({
  catalog,
  menu,
}: {
  catalog: Catalog;
  menu: (c?: string) => void;
}) {
  const { wide, tablet } = useLayout();

  // Derive the available categories and counts directly from the menu.
  const cats = [...new Set(catalog.menu.map((food) => food.category))];

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <T
          accessibilityRole="header"
          weight="display"
          style={{
            color: cream,
            fontSize: wide ? 36 : 30,
            letterSpacing: 0.5,
            flexShrink: 1,
          }}
        >
          Browse by food type
        </T>
        <Link
          label="See full menu"
          onPress={() => menu()}
          display
          textColor={cream}
        />
      </View>

      <View style={styles.grid}>
        {cats.map((category) => {
          const Icon = categoryIcons[category] || Utensils;
          const count = catalog.menu.filter((food) => food.category === category).length;

          return (
            <Pressable
              key={category}
              accessibilityRole="button"
              accessibilityLabel={`Browse ${category}`}
              onPress={() => menu(category)}
              style={({ pressed }) => [
                styles.tile,
                {
                  // Preserve two, three or six columns across supported layouts.
                  width: wide ? "15.7%" : tablet ? "30%" : "47%",
                  backgroundColor: pressed
                    ? "rgba(255, 245, 230, 0.18)"
                    : "rgba(19, 14, 10, 0.32)",
                },
              ]}
            >
              <Icon color={cream} size={25} />
              <T weight="display" style={{ color: cream, fontSize: 20 }}>{category}</T>
              <T style={{ fontSize: 12, color: mutedCream }}>
                {count} available
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { backgroundColor: "transparent", gap: 16 },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  // Translucent tiles reveal the same photo underneath instead of using white cards.
  tile: {
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    gap: 7,
    flexGrow: 1,
  },
});

import {
  ArrowUpRight,
  Utensils,
} from "lucide-react-native";
import {
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { categoryIcons } from "../../constants/categories";
import { useLayout } from "../../hooks/useLayout";
import { Catalog } from "../../types/models";
import { T } from "../common/Typography";

const cream = "#FFF5E6";
const mutedCream = "#E3D9CD";

// Display food categories over the shared homepage background.
export function CategorySection({
  catalog,
  menu,
}: {
  catalog: Catalog;
  menu: (c?: string) => void;
}) {
  const { wide, tablet } = useLayout();

  // Extract unique categories from the available menu items.
  const cats = [
    ...new Set(catalog.menu.map((food) => food.category)),
  ];

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <T
          accessibilityRole="header"
          weight="semi"
          style={{
            color: cream,
            fontSize: wide ? 30 : 25,
            letterSpacing: -1.2,
            flexShrink: 1,
          }}
        >
          Browse by food type
        </T>

        <Pressable
          accessibilityRole="button"
          onPress={() => menu()}
          style={styles.menuLink}
        >
          <T weight="medium" style={{ color: cream }}>
            See full menu
          </T>

          <ArrowUpRight size={16} color={cream} />
        </Pressable>
      </View>

      <View style={styles.grid}>
        {cats.map((category) => {
          const Icon = categoryIcons[category] || Utensils;

          // Calculate the number of available meals in each category.
          const count = catalog.menu.filter(
            (food) => food.category === category,
          ).length;

          return (
            <Pressable
              key={category}
              accessibilityRole="button"
              accessibilityLabel={`Browse ${category}`}
              onPress={() => menu(category)}
              style={({ pressed }) => [
                styles.tile,
                {
                  width: wide
                    ? "15.7%"
                    : tablet
                      ? "30%"
                      : "47%",

                  backgroundColor: pressed
                    ? "rgba(255, 245, 230, 0.18)"
                    : "rgba(19, 14, 10, 0.32)",
                },
              ]}
            >
              <Icon color={cream} size={25} />

              <T
                weight="medium"
                style={{ color: cream }}
              >
                {category}
              </T>

              <T
                style={{
                  fontSize: 12,
                  color: mutedCream,
                }}
              >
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
  section: {
    backgroundColor: "transparent",
    gap: 16,
  },

  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
  },

  menuLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
  },

  // Allow category tiles to wrap responsively on smaller screens.
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },

  // Use translucent tiles to keep the background photograph visible.
  tile: {
    borderWidth: 1,
    borderColor: "rgba(255, 245, 230, 0.20)",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    gap: 7,
    flexGrow: 1,
  },
});
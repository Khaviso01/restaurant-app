import { Utensils } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { categoryIcons } from "../../constants/categories";
import { useLayout } from "../../hooks/useLayout";
import { color } from "../../theme/tokens";
import { Catalog } from "../../types/models";
import { Heading } from "../common/Heading";
import { Link } from "../common/Link";
import { T } from "../common/Typography";

// Generate categories from available food items; no hardcoded category counts.
export function CategorySection({
  catalog,
  menu,
}: {
  catalog: Catalog;
  menu: (c?: string) => void;
}) {
  const { wide, tablet } = useLayout();
  const cats = [...new Set(catalog.menu.map((f) => f.category))];
  return (
    <View>
      <Heading
        title="Browse by food type"
        action={<Link label="See full menu" onPress={() => menu()} />}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {cats.map((c) => {
          const Icon = categoryIcons[c] || Utensils;
          return (
            <Pressable
              key={c}
              onPress={() => menu(c)}
              style={{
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

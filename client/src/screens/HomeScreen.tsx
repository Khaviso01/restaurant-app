import { View } from "react-native";
import { Heading } from "../components/common/Heading";
import { Link } from "../components/common/Link";
import { FoodGrid } from "../components/food/FoodGrid";
import { CategorySection } from "../components/home/CategorySection";
import { HeroSection } from "../components/home/HeroSection";
import { HowItWorks } from "../components/home/HowItWorks";
import { RestaurantStory } from "../components/home/RestaurantStory";
import { useLayout } from "../hooks/useLayout";
import { s } from "../theme/styles";
import { Catalog, Food } from "../types/models";

// Compose reusable homepage sections while keeping navigation
// and presentation responsibilities separate.
export function Home({
  catalog,
  menu,
  showFood,
}: {
  catalog: Catalog;
  menu: (c?: string) => void;
  showFood: (f: Food) => void;
}) {
  // Determine the responsive layout based on screen width.
  const { wide } = useLayout();

  return (
    <>
      {/* Display the hero and category sections with responsive spacing. */}
      <View
        style={[s.section, { paddingTop: wide ? 54 : 28, paddingBottom: 40 }]}
      >
        <View style={[s.container, { gap: 48 }]}>
          <HeroSection catalog={catalog} menu={menu} showFood={showFood} />
          <CategorySection catalog={catalog} menu={menu} />
        </View>
      </View>

      {/* Preview the first four menu items with access to the full menu. */}
      <View
        style={[s.section, { backgroundColor: "#fff", paddingVertical: 44 }]}
      >
        <View style={s.container}>
          <Heading
            title="Today's menu"
            action={<Link label="Full menu" onPress={() => menu()} />}
          />
          <FoodGrid items={catalog.menu.slice(0, 4)} showFood={showFood} />
        </View>
      </View>

      {/* Introduce the ordering process and restaurant brand story. */}
      <HowItWorks />
      <RestaurantStory menu={() => menu()} />
    </>
  );
}
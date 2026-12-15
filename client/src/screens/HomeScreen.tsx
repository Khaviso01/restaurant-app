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

// Compose independent homepage sections without mixing presentation and navigation.
export function Home({
  catalog,
  menu,
  showFood,
}: {
  catalog: Catalog;
  menu: (c?: string) => void;
  showFood: (f: Food) => void;
}) {
  const { wide } = useLayout();
  return (
    <>
      <View
        style={[s.section, { paddingTop: wide ? 54 : 28, paddingBottom: 40 }]}
      >
        <View style={[s.container, { gap: 48 }]}>
          <HeroSection catalog={catalog} menu={menu} showFood={showFood} />
          <CategorySection catalog={catalog} menu={menu} />
        </View>
      </View>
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
      <HowItWorks />
      <RestaurantStory menu={() => menu()} />
    </>
  );
}

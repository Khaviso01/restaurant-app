import { Image, StyleSheet, useWindowDimensions, View } from "react-native";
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

const homeBackground = require("../../assets/hero-bg-image.jpg");

// Both the hero and food categories belong to one uninterrupted background.
export function Home({
  catalog,
  menu,
  showFood,
  heroHeight = 0,
}: {
  catalog: Catalog;
  menu: (c?: string) => void;
  showFood: (f: Food) => void;
  heroHeight?: number;
}) {
  const { wide } = useLayout();
  const { height } = useWindowDimensions();

  // Use the measured scroll viewport when available; otherwise use the window
  // height minus navigation. Taller content can always grow beyond this minimum.
  const minimumHeight = Math.max(0, heroHeight || height - (wide ? 76 : 120));

  return (
    <>
      <View
        testID="hero-section"
        style={[styles.upperHome, { minHeight: minimumHeight }]}
      >
        <Image
          source={homeBackground}
          accessible={false}
          resizeMode="cover"
          style={styles.backgroundImage}
        />

        <HeroSection catalog={catalog} menu={menu} showFood={showFood} />

        <View
          testID="hero-categories"
          style={[s.section, { paddingTop: wide ? 14 : 12, paddingBottom: 32 }]}
        >
          <View style={s.container}>
            <CategorySection catalog={catalog} menu={menu} />
          </View>
        </View>
      </View>

      <View
        style={[s.section, { backgroundColor: "#fff", paddingVertical: 44 }]}
      >
        <View style={s.container}>
          <Heading
            title="Today's menu"
            action={<Link label="Full menu" onPress={() => menu()} display />}
          />
          <FoodGrid items={catalog.menu.slice(0, 4)} showFood={showFood} />
        </View>
      </View>
      <HowItWorks />
      <RestaurantStory menu={() => menu()} />
    </>
  );
}

const styles = StyleSheet.create({
  // This wrapper spans the page from edge to edge, with no padding or rounded corners.
  upperHome: {
    width: "100%",
    position: "relative",
    backgroundColor: "#1D1712",
    borderRadius: 0,
    overflow: "hidden",
    justifyContent: "center",
  },
  // Tone the photograph for contrast without creating an opaque layer over the food.
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    opacity: 0.36,
  },
});

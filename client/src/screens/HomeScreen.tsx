import {
  Image,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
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

// Render the homepage with a shared background for the hero and food categories.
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

  // Calculate the available screen height while accounting for navigation.
  const minimumHeight = Math.max(
    0,
    heroHeight || height - (wide ? 76 : 120),
  );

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

        <HeroSection
          catalog={catalog}
          menu={menu}
          showFood={showFood}
        />

        <View
          testID="hero-categories"
          style={[
            s.section,
            {
              paddingTop: wide ? 14 : 12,
              paddingBottom: 32,
            },
          ]}
        >
          <View style={s.container}>
            <CategorySection catalog={catalog} menu={menu} />
          </View>
        </View>
      </View>

      <View
        style={[
          s.section,
          {
            backgroundColor: "#fff",
            paddingVertical: 44,
          },
        ]}
      >
        <View style={s.container}>
          <Heading
            title="Today's menu"
            action={
              <Link
                label="Full menu"
                onPress={() => menu()}
              />
            }
          />

          <FoodGrid
            items={catalog.menu.slice(0, 4)}
            showFood={showFood}
          />
        </View>
      </View>

      <HowItWorks />
      <RestaurantStory menu={() => menu()} />
    </>
  );
}

const styles = StyleSheet.create({
  // Extend the background across the entire page width without card styling.
  upperHome: {
    width: "100%",
    position: "relative",
    backgroundColor: "#1D1712",
    borderRadius: 0,
    overflow: "hidden",
    justifyContent: "center",
  },

  // Cover both sections with one image and maintain readable text contrast.
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    opacity: 0.36,
  },
});
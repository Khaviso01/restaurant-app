import { ArrowRight } from "lucide-react-native";
import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { Catalog, Food } from "../../types/models";
import { Button } from "../common/Button";
import { T } from "../common/Typography";

const heroColor = {
  base: "#1D1712",
  cream: "#FFF5E6",
  muted: "#E3D9CD",
};

const heroBurger = require("../../../assets/hero-burger.png");

// Render the foreground only; HomeScreen owns the continuous background photograph.
export function HeroSection({
  catalog,
  menu,
  showFood,
}: {
  catalog: Catalog;
  menu: (c?: string) => void;
  showFood: (f: Food) => void;
}) {
  const { wide, tablet, width } = useLayout();
  const [measuredWidth, setMeasuredWidth] = useState(0);

  // Keep the foreground aligned with the site's 1200px content grid.
  // The background itself is not constrained by the content grid.
  const inset = width < 380 ? 20 : 24;
  const gap = wide ? 36 : 8;
  const contentWidth = Math.max(1, Math.min(width - inset * 2, 1200));
  const estimatedWidth = wide
    ? (contentWidth - gap) / 2
    : Math.min(contentWidth, 520);
  const frameWidth = Math.max(1, measuredWidth || estimatedWidth);
  const frameHeight = Math.round(frameWidth * (wide ? 0.94 : 0.90));

  // The supplied burger PNG is portrait with substantial transparent margins.
  // Enlarge it inside a bounded frame and position the visible food at the centre.
  const imageWidth = frameWidth * 1.14;
  const imageHeight = imageWidth * 1.5;
  const imageLeft = (frameWidth - imageWidth) / 2;
  const imageTop = frameHeight * 0.5 - imageHeight * 0.563;

  // Only link the burger artwork to its matching available menu item.
  // If it is unavailable, the hero still promotes the menu through Order now.
  const burger = catalog.menu.find((food) => food.image === "burger");

  const headingSize = wide
    ? Math.min(86, Math.max(60, width * 0.062))
    : tablet
      ? 68
      : width < 380
        ? 44
        : 54;

  return (
    <View
      testID="hero-intro"
      style={[
        styles.content,
        {
          paddingHorizontal: inset,
          paddingTop: wide ? 36 : tablet ? 32 : 28,
          paddingBottom: wide ? 12 : 4,
          flexDirection: wide ? "row" : "column",
          gap,
        },
      ]}
    >
      <View
        style={[
          styles.copy,
          {
            flex: wide ? 1 : undefined,
            width: wide ? undefined : "100%",
            gap: wide ? 22 : 15,
          },
        ]}
      >
        <T
          accessibilityRole="header"
          weight="display"
          style={{
            color: heroColor.cream,
            fontSize: headingSize,
            lineHeight: headingSize * 1.05,
            letterSpacing: 0.5,
            maxWidth: 560,
          }}
        >
          {catalog.restaurant.tagline.toUpperCase()}
        </T>

        <T
          style={{
            color: heroColor.muted,
            fontSize: wide ? 17 : 15,
            lineHeight: wide ? 27 : 23,
            maxWidth: 460,
          }}
        >
          {catalog.restaurant.description}
        </T>

        <Button
          label="Order now"
          onPress={() => menu()}
          secondary
          icon={<ArrowRight size={18} color={heroColor.base} />}
          style={{
            alignSelf: "flex-start",
            backgroundColor: heroColor.cream,
            borderColor: heroColor.cream,
            minHeight: 52,
            paddingHorizontal: 24,
            marginTop: 6,
          }}
        />
      </View>

      <View
        onLayout={({ nativeEvent }) =>
          setMeasuredWidth(nativeEvent.layout.width)
        }
        style={{
          flex: wide ? 1 : undefined,
          minWidth: 0,
          width: wide ? undefined : "100%",
          maxWidth: wide ? undefined : 520,
          alignSelf: "center",
        }}
      >
        <Pressable
          testID="hero-food-frame"
          accessibilityRole={burger ? "button" : "image"}
          accessibilityLabel={
            burger ? "View " + burger.name : "Feasts at K burger"
          }
          disabled={!burger}
          onPress={() => {
            if (burger) showFood(burger);
          }}
          style={({ pressed }) => [
            styles.foodFrame,
            { height: frameHeight, opacity: pressed && burger ? 0.92 : 1 },
          ]}
        >
          <Image
            source={heroBurger}
            accessible={false}
            resizeMode="contain"
            // Keep the transparent image in front of the background at full opacity.
            style={{
              position: "absolute",
              width: imageWidth,
              height: imageHeight,
              left: imageLeft,
              top: imageTop,
            }}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The foreground width is bounded while the homepage background remains full-bleed.
  content: {
    width: "100%",
    maxWidth: 1248,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    minWidth: 0,
    justifyContent: "center",
  },
  foodFrame: {
    width: "100%",
    position: "relative",
    overflow: "hidden",
  },
});

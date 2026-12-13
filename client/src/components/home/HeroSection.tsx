import { ArrowRight } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { color } from "../../theme/tokens";
import { Catalog, Food } from "../../types/models";
import { Button } from "../common/Button";
import { T } from "../common/Typography";
import { ImageFood } from "../food/FoodImage";

// Responsive hero section displaying restaurant information,
// featured food, and a primary call to action.
export function HeroSection({
  catalog,
  menu,
  showFood,
}: {
  catalog: Catalog;
  menu: (c?: string) => void;
  showFood: (f: Food) => void;
}) {
  const { wide, width } = useLayout();

  // Track the actual image container width for responsive sizing.
  const [measuredWidth, setMeasuredWidth] = useState(0);

  // Calculate available space based on the screen size and layout.
  const gap = wide ? 55 : 20;
  const availableWidth = Math.max(1, Math.min(width - 48, 1200));
  const estimatedWidth = wide ? (availableWidth - gap) / 2 : availableWidth;

  // Calculate an explicit image frame height to prevent oversized
  // source images from stretching the hero on web or native.
  const frameHeight = Math.max(
    1,
    Math.round((measuredWidth || estimatedWidth) / 1.17),
  );

  // Retrieve the featured food item and extract unique menu categories.
  const featured = catalog.menu[0];
  const cats = [...new Set(catalog.menu.map((f) => f.category))];

  return (
    // Use a side-by-side layout on wider screens and stack content on mobile.
    <View
      style={{
        flexDirection: wide ? "row" : "column",
        alignItems: "center",
        gap,
      }}
    >
      {/* Restaurant introduction and primary call to action. */}
      <View
        style={{
          flex: wide ? 1 : undefined,
          minWidth: 0,
          width: wide ? undefined : "100%",
          gap: wide ? 20 : 13,
        }}
      >
        {/* Scale the hero heading according to the available screen width. */}
        <T
          weight="semi"
          style={{
            fontSize: wide ? 70 : width < 380 ? 40 : 48,
            lineHeight: wide ? 74 : 49,
            letterSpacing: wide ? -4 : -2.6,
            maxWidth: 570,
          }}
        >
          {catalog.restaurant.tagline}
        </T>

        <T
          style={{
            fontSize: 16,
            lineHeight: 25,
            color: color.muted,
            maxWidth: 480,
          }}
        >
          {catalog.restaurant.description} Discover something delicious, every
          day.
        </T>

        {/* Direct users to the full menu to begin ordering. */}
        <Button
          label="Order now"
          onPress={() => menu()}
          icon={<ArrowRight color="white" size={17} />}
          style={{ alignSelf: "flex-start" }}
        />

        {/* Display restaurant highlights and the dynamic category count. */}
        <View
          style={{
            flexDirection: "row",
            gap: wide ? 24 : 12,
            flexWrap: "wrap",
            marginTop: 8,
          }}
        >
          {[
            { a: String(cats.length), b: "Food categories" },
            { a: "Made fresh", b: "Every order" },
            { a: "At your door", b: "Delivery" },
          ].map((x) => (
            <View key={x.a} style={{ gap: 5 }}>
              <T
                weight="semi"
                style={{ fontSize: wide ? 22 : 16, letterSpacing: -0.7 }}
              >
                {x.a}
              </T>
              <T style={{ color: color.muted, fontSize: 11 }}>{x.b}</T>
            </View>
          ))}
        </View>
      </View>

      {/* Measure the image container whenever its layout changes. */}
      <View
        onLayout={({ nativeEvent }) => setMeasuredWidth(nativeEvent.layout.width)}
        style={{
          flex: wide ? 1 : undefined,
          minWidth: 0,
          width: wide ? undefined : "100%",
          position: "relative",
        }}
      >
        {/* Display the featured food only when a catalogue item exists. */}
        {featured && (
          <Pressable
            onPress={() => showFood(featured)}
            accessibilityRole="button"
            accessibilityLabel={`View featured ${featured.name}`}
            testID="hero-food-frame"
            style={{
              width: "100%",
              height: frameHeight,
              position: "relative",
              overflow: "hidden",
            }}
          >
            {/* Keep the hero image within its calculated frame dimensions. */}
            <ImageFood
              food={featured.image}
              hero
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                aspectRatio: undefined,
                borderRadius: 30,
              }}
            />

            {/* Position the promotional label over the featured image. */}
            <View
              style={{
                position: "absolute",
                bottom: 15,
                right: 15,
                backgroundColor: color.ink,
                padding: 13,
                borderRadius: 14,
              }}
            >
              <T weight="medium" style={{ color: "white" }}>
                Fresh from the grill ↗
              </T>
            </View>
          </Pressable>
        )}
      </View>
    </View>
  );
}
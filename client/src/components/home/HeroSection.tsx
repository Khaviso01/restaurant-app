import { ArrowRight } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { color } from "../../theme/tokens";
import { Catalog, Food } from "../../types/models";
import { Button } from "../common/Button";
import { T } from "../common/Typography";
import { ImageFood } from "../food/FoodImage";

// Hero uses the featured catalogue item; the call to action always opens the menu.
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
  // Measure the image column so its frame remains proportional at each breakpoint.
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const gap = wide ? 55 : 20;
  // Limit the hero to the shared maximum content width.
  const availableWidth = Math.max(1, Math.min(width - 48, 1200));
  const estimatedWidth = wide ? (availableWidth - gap) / 2 : availableWidth;
  // Give the photo frame an explicit height based on its actual column width.
  // This prevents a large source image from stretching the hero on web or native.
  const frameHeight = Math.max(1, Math.round((measuredWidth || estimatedWidth) / 1.17));
  // Use the first available meal for the featured image and count current food categories.
  const featured = catalog.menu[0];
  const cats = [...new Set(catalog.menu.map((f) => f.category))];
  return (
    <View
      style={{
        flexDirection: wide ? "row" : "column",
        alignItems: "center",
        gap,
      }}
    >
      <View
        style={{
          flex: wide ? 1 : undefined,
          minWidth: 0,
          width: wide ? undefined : "100%",
          gap: wide ? 20 : 13,
        }}
      >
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
        <Button
          label="Order now"
          onPress={() => menu()}
          icon={<ArrowRight color="white" size={17} />}
          style={{ alignSelf: "flex-start" }}
        />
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
      <View
        onLayout={({ nativeEvent }) => setMeasuredWidth(nativeEvent.layout.width)}
        style={{
          flex: wide ? 1 : undefined,
          minWidth: 0,
          width: wide ? undefined : "100%",
          position: "relative",
        }}
      >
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

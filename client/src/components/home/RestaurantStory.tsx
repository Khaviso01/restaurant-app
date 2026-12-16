import { Image, View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { picture } from "../../utils/foodImages";
import { Button } from "../common/Button";
import { T } from "../common/Typography";

// Bound the photograph independently of the original image dimensions.
export function RestaurantStory({ menu }: { menu: () => void }) {
  const { wide, width } = useLayout();
  const gap = wide ? 40 : 24;

  // Calculate a bounded image size from the responsive content column.
  const availableWidth = Math.max(1, Math.min(width - 48, 1200));
  const imageWidth = wide ? (availableWidth - gap) / 2 : availableWidth;
  // Cap the image height so a large asset cannot stretch the entire section.
  const imageHeight = Math.min(460, Math.round(imageWidth * 0.8));

  return (
    <View style={[s.section, { backgroundColor: color.paper }]}>
      <View
        style={[
          s.container,
          {
            flexDirection: wide ? "row" : "column",
            alignItems: "center",
            gap,
          },
        ]}
      >
        <View
          style={{
            flex: wide ? 1 : undefined,
            minWidth: 0,
            width: wide ? undefined : "100%",
            height: imageHeight,
            borderRadius: 18,
            overflow: "hidden",
            backgroundColor: color.canvas,
          }}
        >
          <Image
            source={picture("chicken")}
            accessibilityLabel="Grilled chicken meal"
            resizeMode="contain"
            style={{
              position: "absolute",
              width: "100%",
              height: "100%",
              top: 0,
              left: 0,
            }}
          />
        </View>

        <View
          style={{
            flex: wide ? 1 : undefined,
            minWidth: 0,
            width: wide ? undefined : "100%",
            gap: 14,
          }}
        >
          <T
            accessibilityRole="header"
            weight="display"
            style={{
              fontSize: wide ? 44 : 36,
              letterSpacing: 0.5,
            }}
          >
            Cooked with care, served with flavour.
          </T>

          <T style={s.muted}>
            Our menu celebrates honest ingredients, generous portions and
            flavours worth coming back for.
          </T>

          <Button
            label="Find your feast"
            onPress={menu}
            style={{ alignSelf: "flex-start" }}
          />
        </View>
      </View>
    </View>
  );
}
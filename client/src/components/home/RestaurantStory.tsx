import { View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { s } from "../../theme/styles";
import { Button } from "../common/Button";
import { T } from "../common/Typography";
import { ImageFood } from "../food/FoodImage";

// A secondary editorial section uses restaurant photography and a menu action.
export function RestaurantStory({ menu }: { menu: () => void }) {
  const { wide } = useLayout();
  return (
    <View style={[s.section, { backgroundColor: "#fff" }]}>
      <View
        style={[
          s.container,
          {
            flexDirection: wide ? "row" : "column",
            alignItems: "center",
            gap: 30,
          },
        ]}
      >
        <View
          style={{
            flex: wide ? 1 : undefined,
            width: wide ? undefined : "100%",
          }}
        >
          <ImageFood food="chicken" style={{ aspectRatio: 1.45 }} />
        </View>
        <View style={{ flex: 1, gap: 14 }}>
          <T weight="semi" style={{ fontSize: 32, letterSpacing: -1.5 }}>
            Cooked with care, served with flavour.
          </T>
          <T style={s.muted}>
            Our menu celebrates honest ingredients, generous portions and
            flavours worth coming back for.
          </T>
          <Button
            label="Find your feast"
            onPress={() => menu()}
            style={{ alignSelf: "flex-start" }}
          />
        </View>
      </View>
    </View>
  );
}

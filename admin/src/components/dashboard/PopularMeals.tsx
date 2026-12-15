import { View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { CardBox } from "../common/Card";
import { Heading } from "../common/Heading";
import { T } from "../common/Typography";

// Rank meal sales by quantities in saved orders.
export function PopularMeals({ best }: { best: [string, number][] }) {
  return (
    <CardBox>
      <Heading title="Most ordered meals" subtitle="Ranked by quantity sold" />
      {best.length ? (
        best.map(([name, n]) => (
          <View key={name} style={{ gap: 6 }}>
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <T>{name}</T>
              <T weight="medium">{n}</T>
            </View>
            <View
              style={{
                height: 8,
                borderRadius: 5,
                backgroundColor: color.canvas,
              }}
            >
              <View
                style={{
                  height: 8,
                  borderRadius: 5,
                  backgroundColor: color.ink,
                  width: ((n / best[0][1]) * 100 + "%") as `${number}%`,
                }}
              />
            </View>
          </View>
        ))
      ) : (
        <T style={s.muted}>
          No sales yet. Place a customer test order to populate the chart.
        </T>
      )}
    </CardBox>
  );
}

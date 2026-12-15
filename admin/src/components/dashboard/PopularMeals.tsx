import { View } from "react-native";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { CardBox } from "../common/Card";
import { Heading } from "../common/Heading";
import { T } from "../common/Typography";

// Display the most ordered meals ranked by total quantities.
export function PopularMeals({ best }: { best: [string, number][] }) {
  return (
    <CardBox>
      <Heading title="Most ordered meals" subtitle="Ranked by quantity sold" />

      {/* Render ranked meals when order data is available. */}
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
              {/* Scale each bar relative to the highest-ranked meal's quantity. */}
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
        // Provide fallback feedback when no meal sales data is available.
        <T style={s.muted}>
          No sales yet. Place a customer test order to populate the chart.
        </T>
      )}
    </CardBox>
  );
}
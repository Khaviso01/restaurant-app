import { View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { color } from "../../theme/tokens";
import { CardBox } from "../common/Card";
import { Heading } from "../common/Heading";
import { T } from "../common/Typography";

// Display seven daily revenue totals at a consistent scale, including zero days.
export function RevenueChart({
  daily,
}: {
  daily: { label: string; value: number }[];
}) {
  const { wide } = useLayout();
  // Use a non-zero chart maximum so an empty revenue week remains renderable.
  const maximum = Math.max(...daily.map((d) => d.value), 1);
  return (
    <CardBox style={{ flex: wide ? 1.5 : undefined }}>
      <Heading
        title="Revenue overview"
        subtitle="Last 7 days · delivered orders"
      />
      <View
        testID="revenue-chart"
        style={{
          flexDirection: "row",
          height: 175,
          alignItems: "flex-end",
          gap: 10,
        }}
      >
        {daily.map((d, i) => (
          <View key={i} style={{ flex: 1, alignItems: "center", gap: 6 }}>
            <T style={{ fontSize: 9, color: color.muted }}>
              {d.value ? "R" + Math.round(d.value / 100) : "–"}
            </T>
            <View
              style={{
                height: Math.max(4, Math.round((d.value / maximum) * 130)),
                backgroundColor: i === 6 ? color.ink : "#C8C7C0",
                width: "75%",
                borderRadius: 5,
              }}
            />
            <T style={{ fontSize: 11, color: color.muted }}>{d.label}</T>
          </View>
        ))}
      </View>
    </CardBox>
  );
}

import { View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { color } from "../../theme/tokens";
import { CardBox } from "../common/Card";
import { Heading } from "../common/Heading";
import { T } from "../common/Typography";

// Visualise revenue from delivered orders over the last seven days.
export function RevenueChart({
  daily,
}: {
  daily: { label: string; value: number }[];
}) {
  const { wide } = useLayout();

  // Determine the chart scale while preventing division by zero.
  const maximum = Math.max(...daily.map((d) => d.value), 1);

  return (
    <CardBox style={{ flex: wide ? 1.5 : undefined }}>
      <Heading
        title="Revenue overview"
        subtitle="Last 7 days · delivered orders"
      />

      {/* Provide a responsive chart container with a dedicated test identifier. */}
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
            {/* Convert revenue from cents to rounded ZAR for display. */}
            <T style={{ fontSize: 9, color: color.muted }}>
              {d.value ? "R" + Math.round(d.value / 100) : "–"}
            </T>

            {/* Scale bars proportionally, retain visibility on zero-revenue
                days, and highlight the final day of the reporting period. */}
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
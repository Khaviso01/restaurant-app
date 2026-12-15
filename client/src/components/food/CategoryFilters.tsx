import { ScrollView, View } from "react-native";
import { Button } from "../common/Button";

// Category pills stay in one row and scroll horizontally on narrow screens.
export function CategoryFilters({
  categories,
  selected,
  onChange,
}: {
  categories: string[];
  selected: string;
  onChange: (category: string) => void;
}) {
  return (
    <View style={{ width: "100%", minWidth: 0 }}>
      <ScrollView
        horizontal
        accessibilityLabel="Menu category filters"
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexDirection: "row",
          gap: 8,
          paddingVertical: 2,
          paddingRight: 4,
        }}
      >
        {categories.map((category) => (
          <Button
            key={category}
            label={category}
            secondary={category !== selected}
            onPress={() => onChange(category)}
            style={{ flexShrink: 0 }}
          />
        ))}
      </ScrollView>
    </View>
  );
}

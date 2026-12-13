import { ScrollView, View } from "react-native";
import { Button } from "../common/Button";

// Render horizontally scrollable category filters for the restaurant menu.
export function CategoryFilters({
  categories,
  selected,
  onChange,
}: {
  categories: string[]; // Available menu categories.
  selected: string; // Currently selected category.
  onChange: (category: string) => void; // Callback for category selection.
}) {
  return (
    <View style={{ width: "100%", minWidth: 0 }}>
      {/* Keep category buttons in a single scrollable row on smaller screens. */}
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
        {/* Dynamically render a filter button for each available category. */}
        {categories.map((category) => (
          <Button
            key={category}
            label={category}

            // Highlight the selected category using primary button styling.
            secondary={category !== selected}

            // Notify the parent component when a category is selected.
            onPress={() => onChange(category)}

            // Prevent buttons from shrinking on narrow screens.
            style={{ flexShrink: 0 }}
          />
        ))}
      </ScrollView>
    </View>
  );
}
import { Search } from "lucide-react-native";
import { TextInput, View } from "react-native";
import { Button } from "../components/common/Button";
import { Empty } from "../components/common/EmptyState";
import { Heading } from "../components/common/Heading";
import { T } from "../components/common/Typography";
import { CategoryFilters } from "../components/food/CategoryFilters";
import { FoodGrid } from "../components/food/FoodGrid";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { Catalog, Food } from "../types/models";

// Menu screen supporting meal discovery, search, and category filtering.
export function Menu({
  catalog,
  category,
  setCategory,
  search,
  setSearch,
  showFood,
}: {
  catalog: Catalog;
  category: string;
  setCategory: (s: string) => void;
  search: string;
  setSearch: (s: string) => void;
  showFood: (f: Food) => void;
}) {
  // Filter meals by the selected category and case-insensitive search query.
  // Search across meal names, descriptions, and categories.
  const list = catalog.menu.filter(
    (f) =>
      (category === "All" || f.category === category) &&
      (f.name + " " + f.description + " " + f.category)
        .toLowerCase()
        .includes(search.toLowerCase()),
  );

  return (
    <View style={[s.section, { backgroundColor: color.paper }]}>
      <View style={[s.container, { gap: 16 }]}>
        <Heading
          title="Explore our menu"
          subtitle="Find your favourites, and make them your own."
        />

        {/* Controlled search input for filtering meals as the customer types. */}
        <View style={[s.input, s.row]}>
          <Search size={19} color={color.muted} />
          <TextInput
            accessibilityLabel="Search menu"
            placeholder="Search meals, ingredients..."
            value={search}
            onChangeText={setSearch}
            style={{
              flex: 1,
              fontFamily: "Geist_400Regular",
              fontSize: 15,
              color: color.ink,
            }}
          />
        </View>

        {/* Generate unique categories dynamically from the available menu. */}
        <CategoryFilters
          categories={["All", ...new Set(catalog.menu.map((f) => f.category))]}
          selected={category}
          onChange={setCategory}
        />

        {/* Display the number of meals matching the current filters. */}
        <T style={{ color: color.muted }}>{list.length} meals</T>

        {/* Render matching meals or provide an option to reset empty results. */}
        {list.length ? (
          <FoodGrid items={list} showFood={showFood} />
        ) : (
          <Empty
            title="No meals found"
            detail="Try another search or category."
            action={
              <Button
                label="Reset filters"
                onPress={() => {
                  setCategory("All");
                  setSearch("");
                }}
              />
            }
          />
        )}
      </View>
    </View>
  );
}
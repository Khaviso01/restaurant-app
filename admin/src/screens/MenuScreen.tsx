import { Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Button } from "../components/common/Button";
import { CardBox } from "../components/common/Card";
import { Empty } from "../components/common/EmptyState";
import { Heading } from "../components/common/Heading";
import { Field } from "../components/common/Input";
import { Link } from "../components/common/Link";
import { T } from "../components/common/Typography";
import { ImageFood } from "../components/food/FoodImage";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { Food } from "../types/models";
import { money } from "../utils/pricing";

// Administrative menu management screen supporting food discovery,
// item creation, editing, and deletion with explicit confirmation.
export function MenuManager({
  foods,
  edit,
  remove,
}: {
  foods: Food[];
  edit: (f: Food | null) => void;
  remove: (id: string) => Promise<void>;
}) {
  // Track search input, the selected deletion target, and request state.
  const [search, setSearch] = useState(""),
    [confirm, setConfirm] = useState<string | null>(null),
    [busy, setBusy] = useState(false);

  // Filter food items by name or category using case-insensitive matching.
  const list = foods.filter((f) =>
    (f.name + " " + f.category).toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <>
      {/* Passing null to the editor opens the food creation form. */}
      <Heading
        title="Food items"
        subtitle="Add meals, update prices and customise available options."
        action={
          <Button
            label="Add food item"
            onPress={() => edit(null)}
            icon={<Plus size={16} color="white" />}
          />
        }
      />

      <Field
        label="Search food"
        value={search}
        onChangeText={setSearch}
        placeholder="Name or category"
      />

      {/* Display an empty state when no food items match the search. */}
      {!list.length && (
        <Empty
          title="No food items"
          detail="Add a new meal or clear your search."
        />
      )}

      {/* Render individual food cards with management controls. */}
      {list.map((food) => (
        <CardBox key={food.id}>
          <View
            style={{ flexDirection: "row", gap: 14, alignItems: "flex-start" }}
          >
            <ImageFood
              food={food.image}
              style={{ width: 85, height: 85, aspectRatio: 1 }}
            />

            <View style={{ flex: 1, gap: 5 }}>
              <T weight="semi" style={{ fontSize: 18 }}>
                {food.name}
              </T>

              <T style={s.muted}>
                {food.category} · {money(food.price)}
              </T>

              {/* Indicate customer availability and customisation group count. */}
              <T
                style={{
                  color: food.available ? color.green : color.muted,
                  fontSize: 12,
                }}
              >
                {food.available ? "Available" : "Hidden"} · {food.groups.length}{" "}
                option groups
              </T>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                <Link label="Edit" onPress={() => edit(food)} />

                {/* Select the deletion target without immediately removing it. */}
                <Pressable
                  onPress={() => setConfirm(food.id)}
                  style={[s.row, { paddingVertical: 8 }]}
                >
                  <Trash2 size={15} color={color.red} />
                  <T style={{ color: color.red }}>Delete</T>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Require explicit confirmation before permanently deleting an item. */}
          {confirm === food.id && (
            <View style={{ gap: 8 }}>
              <T weight="medium">
                Permanently delete this item? Existing order history is
                retained.
              </T>

              <View style={s.row}>
                <Button
                  secondary
                  label="Cancel"
                  onPress={() => setConfirm(null)}
                />

                <Button
                  disabled={busy}
                  label="Confirm delete"
                  onPress={async () => {
                    // Disable confirmation while the removal request is active.
                    setBusy(true);
                    await remove(food.id);
                    setBusy(false);
                    setConfirm(null);
                  }}
                />
              </View>
            </View>
          )}
        </CardBox>
      ))}
    </>
  );
}
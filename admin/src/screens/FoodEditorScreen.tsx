import { useToast } from "../components/common/Toast";
import { useState } from "react";
import { View } from "react-native";
import { Button } from "../components/common/Button";
import { CardBox } from "../components/common/Card";
import { Choice } from "../components/common/Choice";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Heading } from "../components/common/Heading";
import { Field } from "../components/common/Input";
import { Link } from "../components/common/Link";
import { T } from "../components/common/Typography";
import { ImageFood } from "../components/food/FoodImage";
import { ModifierGroupEditor } from "../components/forms/ModifierGroupEditor";
import { blankFood } from "../constants/blankFood";
import { Food, Group } from "../types/models";
import { errorText } from "../utils/errors";
import { uid } from "../utils/id";

// Food management screen for creating and editing menu items,
// including pricing, images, availability, and customisation groups.
export function FoodEditor({
  item,
  cancel,
  save,
}: {
  item: Food | null;
  cancel: () => void;
  save: (item: Food) => Promise<void>;
}) {
  const notify = useToast();

  // Initialise the form with an existing food item or default values.
  const [form, setForm] = useState<Food>(item || blankFood),
    [price, setPrice] = useState(item ? String(item.price / 100) : ""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);

  // Update individual form properties while maintaining type safety.
  const set = <K extends keyof Food>(key: K, value: Food[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  // Replace the matching customisation group without mutating the form.
  const groupChange = (id: string, next: Group) =>
    set(
      "groups",
      form.groups.map((g) => (g.id === id ? next : g)),
    );

  // Create a modifier group with unique identifiers and default selection limits.
  const addGroup = () =>
    set("groups", [
      ...form.groups,
      {
        id: uid(),
        name: "New options",
        min: 0,
        max: 1,
        options: [{ id: uid(), name: "New option", price: 0 }],
      },
    ]);

  // Validate pricing and submit the food item through the parent callback.
  const submit = async () => {
    setBusy(true);
    setError("");

    try {
      if (!price.trim() || !Number.isFinite(Number(price)))
        throw new Error("Enter a valid price.");

      // Convert the entered ZAR amount into integer cents before saving.
      await save({ ...form, price: Math.round(Number(price) * 100) });
    } catch (e) {
      setError(errorText(e));
      notify(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Heading
        title={item ? "Edit food item" : "Add food item"}
        action={<Link label="Cancel" onPress={cancel} />}
      />

      {/* Manage the food item's basic information and pricing. */}
      <CardBox>
        <ErrorBox message={error} />

        <Field
          label="Food name"
          value={form.name}
          onChangeText={(v) => set("name", v)}
        />
        <Field
          label="Category"
          value={form.category}
          onChangeText={(v) => set("category", v)}
          placeholder="Burgers, Grills, Starters…"
        />
        <Field
          label="Description"
          value={form.description}
          onChangeText={(v) => set("description", v)}
          multiline
        />
        <Field
          label="Price (ZAR)"
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
        />

        {/* Allow selection from predefined food images. */}
        <T weight="semi">Food image</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {["burger", "chicken", "pizza", "fries", "brownie", "shake"].map(
            (img) => (
              <Button
                key={img}
                label={img}
                secondary={form.image !== img}
                onPress={() => set("image", img)}
              />
            ),
          )}
        </View>

        {/* Support custom image URLs and preview the selected image. */}
        <Field
          label="Or enter HTTPS image URL"
          value={form.image.startsWith("https") ? form.image : ""}
          onChangeText={(v) => set("image", v)}
        />
        <ImageFood food={form.image} style={{ width: 140, height: 125 }} />

        {/* Control whether the meal is available to customers. */}
        <Choice
          label="Available for customers"
          selected={form.available}
          onPress={() => set("available", !form.available)}
        />
      </CardBox>

      {/* Manage meal customisation groups, selection limits, and paid extras. */}
      <CardBox>
        <Heading
          title="Customisation groups"
          subtitle="Define selection limits, included sides and paid extras."
          action={<Link label="Add group" onPress={addGroup} />}
        />

        {form.groups.map((g) => (
          <ModifierGroupEditor
            key={g.id}
            g={g}
            groupChange={groupChange}
            removeGroup={() =>
              set(
                "groups",
                form.groups.filter((x) => x.id !== g.id),
              )
            }
          />
        ))}

        {/* Disable the save action while a submission is in progress. */}
        <Button
          label={busy ? "Saving…" : "Save food item"}
          disabled={busy}
          onPress={submit}
        />
        <Button secondary label="Cancel" onPress={cancel} />
      </CardBox>
    </>
  );
}
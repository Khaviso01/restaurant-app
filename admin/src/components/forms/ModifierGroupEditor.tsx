import { View } from "react-native";
import { color } from "../../theme/tokens";
import { Group } from "../../types/models";
import { uid } from "../../utils/id";
import { Button } from "../common/Button";
import { CardBox } from "../common/Card";
import { Field } from "../common/Input";
import { Link } from "../common/Link";

// Edit one modifier group and its options without changing the rest of the meal.
export function ModifierGroupEditor({
  g,
  groupChange,
  removeGroup,
}: {
  g: Group;
  groupChange: (id: string, next: Group) => void;
  removeGroup: () => void;
}) {
  return (
    <CardBox style={{ backgroundColor: "#F8F7F4" }}>
      <Field
        label="Group name"
        value={g.name}
        onChangeText={(name) => groupChange(g.id, { ...g, name })}
      />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Field
            label="Minimum selections"
            keyboardType="number-pad"
            value={String(g.min)}
            onChangeText={(v) =>
              groupChange(g.id, { ...g, min: Number(v) || 0 })
            }
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Maximum selections"
            keyboardType="number-pad"
            value={String(g.max)}
            onChangeText={(v) =>
              groupChange(g.id, { ...g, max: Number(v) || 0 })
            }
          />
        </View>
      </View>
      {g.options.map((o) => (
        <View
          key={o.id}
          style={{
            gap: 7,
            borderTopWidth: 1,
            borderColor: color.border,
            paddingTop: 10,
          }}
        >
          <Field
            label="Option name"
            value={o.name}
            onChangeText={(name) =>
              groupChange(g.id, {
                ...g,
                options: g.options.map((x) =>
                  // Identify the option being renamed without modifying its price.
                  x.id === o.id ? { ...x, name } : x,
                ),
              })
            }
          />
          <Field
            label="Extra price (ZAR; 0 = included)"
            keyboardType="decimal-pad"
            value={String(o.price / 100)}
            onChangeText={(v) =>
              groupChange(g.id, {
                ...g,
                options: g.options.map((x) =>
                  x.id === o.id
                    // Convert the extra price from rand into integer cents.
                    ? { ...x, price: Math.round((Number(v) || 0) * 100) }
                    : x,
                ),
              })
            }
          />
          <Link
            label="Remove option"
            onPress={() =>
              groupChange(g.id, {
                ...g,
                // Remove only the selected option from this modifier group.
                options: g.options.filter((x) => x.id !== o.id),
              })
            }
          />
        </View>
      ))}
      <Link
        label="Add option"
        onPress={() =>
          groupChange(g.id, {
            ...g,
            options: [
              // Keep existing options and add a unique ID for the new option.
              ...g.options,
              { id: uid(), name: "New option", price: 0 },
            ],
          })
        }
      />
      <Button secondary label="Remove group" onPress={() => removeGroup()} />
    </CardBox>
  );
}

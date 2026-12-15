import { View } from "react-native";
import { color } from "../../theme/tokens";
import { Group } from "../../types/models";
import { uid } from "../../utils/id";
import { Button } from "../common/Button";
import { CardBox } from "../common/Card";
import { Field } from "../common/Input";
import { Link } from "../common/Link";

// Manage individual meal modifier groups and their customisation options.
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

      {/* Configure the minimum and maximum selections allowed per group. */}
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

      {/* Render editable fields for each existing modifier option. */}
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
          {/* Update the selected option without modifying other options. */}
          <Field
            label="Option name"
            value={o.name}
            onChangeText={(name) =>
              groupChange(g.id, {
                ...g,
                options: g.options.map((x) =>
                  x.id === o.id ? { ...x, name } : x,
                ),
              })
            }
          />

          {/* Display prices in ZAR and convert edited values back to cents. */}
          <Field
            label="Extra price (ZAR; 0 = included)"
            keyboardType="decimal-pad"
            value={String(o.price / 100)}
            onChangeText={(v) =>
              groupChange(g.id, {
                ...g,
                options: g.options.map((x) =>
                  x.id === o.id
                    ? { ...x, price: Math.round((Number(v) || 0) * 100) }
                    : x,
                ),
              })
            }
          />

          {/* Remove the selected option using its unique identifier. */}
          <Link
            label="Remove option"
            onPress={() =>
              groupChange(g.id, {
                ...g,
                options: g.options.filter((x) => x.id !== o.id),
              })
            }
          />
        </View>
      ))}

      {/* Append a new option with a unique ID and no additional cost. */}
      <Link
        label="Add option"
        onPress={() =>
          groupChange(g.id, {
            ...g,
            options: [
              ...g.options,
              { id: uid(), name: "New option", price: 0 },
            ],
          })
        }
      />

      {/* Delegate removal of the entire modifier group to the parent. */}
      <Button secondary label="Remove group" onPress={() => removeGroup()} />
    </CardBox>
  );
}
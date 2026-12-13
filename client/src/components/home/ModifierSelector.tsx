import { View } from "react-native";
import { color } from "../../theme/tokens";
import { Group, Selections } from "../../types/models";
import { money } from "../../utils/pricing";
import { Choice } from "../common/Choice";
import { T } from "../common/Typography";

// Display meal customisation options, additional costs, and selection limits.
export function ModifierSelector({
  g,
  selections,
  toggle,
}: {
  g: Group; // Modifier group containing available options.
  selections: Selections; // Current user selections.
  toggle: (groupId: string, optionId: string, max: number) => void;
}) {
  return (
    <View style={{ gap: 9, marginBottom: 12 }}>
      {/* Display the modifier group name. */}
      <T weight="semi" style={{ fontSize: 17 }}>
        {g.name}
      </T>

      {/* Indicate whether selection is required or optional
          and display the allowed selection limit. */}
      <T style={{ fontSize: 12, color: color.muted }}>
        {g.min ? "Required · " : "Optional · "}Select{" "}
        {g.min === g.max ? g.min : "up to " + g.max}
      </T>

      {/* Render the available customisation options. */}
      {g.options.map((o) => (
        <Choice
          key={o.id}

          // Check whether the option is currently selected.
          selected={!!selections[g.id]?.includes(o.id)}

          // Pass the group, option, and maximum selection limit to the handler.
          onPress={() => toggle(g.id, o.id, g.max)}
          label={o.name}

          // Display the additional cost or indicate that the option is included.
          detail={o.price ? "+" + money(o.price) : "Included"}
        />
      ))}
    </View>
  );
}
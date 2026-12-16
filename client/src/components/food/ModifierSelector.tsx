import { View } from "react-native";
import { color } from "../../theme/tokens";
import { Group, Selections } from "../../types/models";
import { money } from "../../utils/pricing";
import { Choice } from "../common/Choice";
import { T } from "../common/Typography";

// Show included and paid choices with their selection limit.
export function ModifierSelector({
  g,
  selections,
  toggle,
}: {
  g: Group;
  selections: Selections;
  toggle: (groupId: string, optionId: string, max: number) => void;
}) {
  return (
    <View style={{ gap: 9, marginBottom: 12 }}>
      <T accessibilityRole="header" weight="display" style={{ fontSize: 22 }}>
        {g.name}
      </T>
      <T style={{ fontSize: 12, color: color.muted }}>
        {g.min ? "Required · " : "Optional · "}Select{" "}
        {g.min === g.max ? g.min : "up to " + g.max}
      </T>
      {g.options.map((o) => (
        <Choice
          key={o.id}
          selected={!!selections[g.id]?.includes(o.id)}
          onPress={() => toggle(g.id, o.id, g.max)}
          label={o.name}
          detail={o.price ? "+" + money(o.price) : "Included"}
        />
      ))}
    </View>
  );
}

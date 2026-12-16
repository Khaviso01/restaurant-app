import { View } from "react-native";
import { s } from "../../theme/styles";
import { TestCard } from "../../types/models";
import { Choice } from "../common/Choice";
import { T } from "../common/Typography";

// Shared sandbox chooser. Only predefined test cards are selectable.
export function CardPicker({
  cards,
  cardId,
  onSelect,
}: {
  cards: TestCard[];
  cardId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <T accessibilityRole="header" weight="display" style={{ fontSize: 20 }}>Payment method (test only)</T>
      <T style={s.muted}>
        Select a test card. No money is charged and no real card information is
        needed.
      </T>
      {cards.map((card) => (
        <Choice
          key={card.id}
          label={card.label}
          detail={"•••• " + card.last4}
          selected={cardId === card.id}
          onPress={() => onSelect(card.id)}
        />
      ))}
    </View>
  );
}

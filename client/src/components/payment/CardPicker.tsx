import { View } from "react-native";
import { s } from "../../theme/styles";
import { TestCard } from "../../types/models";
import { Choice } from "../common/Choice";
import { T } from "../common/Typography";

// Reusable sandbox payment selector that allows customers
// to choose from predefined test cards without entering real card details.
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
      <T weight="semi">Payment method (test only)</T>

      {/* Inform customers that payments are simulated and no charges apply. */}
      <T style={s.muted}>
        Select a test card. No money is charged and no real card information is
        needed.
      </T>

      {/* Render available test cards using the reusable Choice component. */}
      {cards.map((card) => (
        <Choice
          key={card.id}
          label={card.label}
          detail={"•••• " + card.last4}
          // Identify the currently selected card using its unique ID.
          selected={cardId === card.id}
          onPress={() => onSelect(card.id)}
        />
      ))}
    </View>
  );
}
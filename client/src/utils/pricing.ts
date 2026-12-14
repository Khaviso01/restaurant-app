import { CartLine, Food, Selections } from "../types/models";

// Shared pricing logic.
export const money = (cents: number) => "R" + (cents / 100).toFixed(2);

export const unitPrice = (food: Food, selections: Selections) =>
  food.price +
  food.groups.reduce(
    (total, g) =>
      total +
      g.options
        .filter((o) => selections[g.id]?.includes(o.id))
        .reduce((sum, o) => sum + o.price, 0),
    0,
  );

export const lineTotal = (line: CartLine) =>
  unitPrice(line.food, line.selections) * line.quantity;

import { CartLine, Food, Selections } from "../types/models";

// Format integer cents as South African rand without changing the stored amount.
export const money = (cents: number) => "R" + (cents / 100).toFixed(2);

// Add only the prices of the selected meal modifiers.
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

// Multiply the configured unit price by the chosen quantity.
export const lineTotal = (line: CartLine) =>
  unitPrice(line.food, line.selections) * line.quantity;

// Shared pricing logic.
export const money = (cents: number) => "R" + (cents / 100).toFixed(2);

// Format integer cents as South African rand without changing the stored amount.
export const money = (cents: number) => "R" + (cents / 100).toFixed(2);

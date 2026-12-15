import { Food, Selections } from "../types/models";

// Choose the least expensive required options, keeping menu order for ties.
// Never add optional drinks, extras or ingredient changes automatically.
export function defaultSelections(
  food: Food,
  existing?: Selections,
): Selections {
  return Object.fromEntries(
    food.groups.map((group) => {
      // Remove obsolete or duplicated options from the previous selection.
      const valid = [...new Set(existing?.[group.id] || [])]
        .filter((id) => group.options.some((option) => option.id === id))
        .slice(0, group.max);
      if (valid.length >= group.min) return [group.id, valid];
      // Fill missing required slots using the lowest-priced available options.
      const required = [...group.options]
        .sort((a, b) => a.price - b.price)
        .slice(0, group.min)
        .map((option) => option.id);
      return [group.id, required];
    }),
  );
}

// Match selections regardless of the order in which the customer chose options.
export function sameSelections(a: Selections, b: Selections) {
  // Compare the union of groups, including groups that are absent from one selection.
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((id) => {
    const left = a[id] || [];
    const right = b[id] || [];
    return (
      left.length === right.length &&
      left.every((option) => right.includes(option))
    );
  });
}

// Shared errors logic.
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong.";

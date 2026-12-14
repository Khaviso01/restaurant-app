// Shared errors logic.
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Try again.";

// Convert an unknown error into a message suitable for the interface.
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong.";

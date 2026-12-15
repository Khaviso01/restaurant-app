// Generate local identifiers for cart lines or editable menu options; not authentication tokens.
export const uid = () =>
  Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 11);

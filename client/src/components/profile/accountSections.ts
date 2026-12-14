// Define the supported account settings panels within the profile workspace.
export type AccountSection = "personal" | "delivery";

// Centralise account section titles and descriptions for consistent
// presentation across the profile interface.
export const accountSections: Record<
  AccountSection,
  { title: string; description: string }
> = {
  // Personal information and contact details management.
  personal: {
    title: "Personal information",
    description: "Manage your name and contact details.",
  },

  // Default delivery address management for future orders.
  delivery: {
    title: "Delivery address",
    description: "Set the default address for your next order.",
  },
};
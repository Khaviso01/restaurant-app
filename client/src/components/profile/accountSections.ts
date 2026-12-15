// Each account setting opens a distinct panel within the shared profile workspace.
export type AccountSection = "personal" | "delivery";

export const accountSections: Record<
  AccountSection,
  { title: string; description: string }
> = {
  personal: {
    title: "Personal information",
    description: "Manage your name and contact details.",
  },
  delivery: {
    title: "Delivery address",
    description: "Set the default address for your next order.",
  },
};

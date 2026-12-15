// Fixed sandbox instruments only. Never collect or store real card numbers or CVVs.
export const testCards = [
  { id: "test-visa", brand: "Visa", last4: "4242", label: "Visa test card" },
  {
    id: "test-mastercard",
    brand: "Mastercard",
    last4: "4444",
    label: "Mastercard test card",
  },
  {
    id: "test-decline",
    brand: "Visa",
    last4: "0002",
    label: "Declined test card",
  },
];

export const findTestCard = (id) => testCards.find((card) => card.id === id);

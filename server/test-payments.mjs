// Fixed sandbox payment methods for testing without collecting real card details.
export const testCards = [
  { id: "test-visa", brand: "Visa", last4: "4242", label: "Visa test card" },
  {
    id: "test-mastercard",
    brand: "Mastercard",
    last4: "4444",
    label: "Mastercard test card",
  },

  // Simulate declined transactions to test payment failure handling.
  {
    id: "test-decline",
    brand: "Visa",
    last4: "0002",
    label: "Declined test card",
  },
];

// Retrieve an approved sandbox payment method using its unique identifier.
export const findTestCard = (id) => testCards.find((card) => card.id === id);
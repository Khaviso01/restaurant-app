import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { CartLine } from "../../types/models";

// Maintain independent cart lines and support quantity edits, removal and clearing.
export const cart = createSlice({
  name: "cart",
  initialState: [] as CartLine[],
  reducers: {
    // Replace the basket with a snapshot restored from persistent storage.
    restore: (_, a: PayloadAction<CartLine[]>) => a.payload,
    // Append a distinct configured meal; Redux Toolkit handles the immutable update.
    add: (state, a: PayloadAction<CartLine>) => {
      state.push(a.payload);
    },
    // Add a complete saved order without replacing existing cart items.
    addMany: (state, a: PayloadAction<CartLine[]>) => {
      state.push(...a.payload);
    },
    update: (state, a: PayloadAction<CartLine>) => {
      // Find the original cart line by its stable identifier before replacing it.
      const i = state.findIndex((l) => l.id === a.payload.id);
      if (i >= 0) state[i] = a.payload;
    },
    quantity: (state, a: PayloadAction<{ id: string; quantity: number }>) => {
      // Clamp quantity updates to the backend's accepted range.
      const line = state.find((l) => l.id === a.payload.id);
      if (line) line.quantity = Math.max(1, Math.min(99, a.payload.quantity));
    },
    // Remove by cart-line ID so other customisations of the same meal remain.
    remove: (state, a: PayloadAction<string>) =>
      state.filter((l) => l.id !== a.payload),
    // Reset the basket after a confirmed clear or completed checkout.
    clear: () => [],
  },
});

export const cartActions = cart.actions;

export const cartReducer = cart.reducer;

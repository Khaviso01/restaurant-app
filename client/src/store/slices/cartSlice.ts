import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { CartLine } from "../../types/models";

// Shared cart slice logic.
export const cart = createSlice({
  name: "cart",
  initialState: [] as CartLine[],
  reducers: {
    restore: (_, a: PayloadAction<CartLine[]>) => a.payload,
    add: (state, a: PayloadAction<CartLine>) => {
      state.push(a.payload);
    },
    // Add a complete saved order without replacing existing cart items.
    addMany: (state, a: PayloadAction<CartLine[]>) => {
      state.push(...a.payload);
    },
    update: (state, a: PayloadAction<CartLine>) => {
      const i = state.findIndex((l) => l.id === a.payload.id);
      if (i >= 0) state[i] = a.payload;
    },
    quantity: (state, a: PayloadAction<{ id: string; quantity: number }>) => {
      const line = state.find((l) => l.id === a.payload.id);
      if (line) line.quantity = Math.max(1, Math.min(99, a.payload.quantity));
    },
    remove: (state, a: PayloadAction<string>) =>
      state.filter((l) => l.id !== a.payload),
    clear: () => [],
  },
});

export const cartActions = cart.actions;

export const cartReducer = cart.reducer;

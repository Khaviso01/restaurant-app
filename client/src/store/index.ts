import { configureStore } from "@reduxjs/toolkit";
import { cartReducer } from "./slices/cartSlice";

// Configure the Redux cart store and expose its state and dispatch types.
export const store = configureStore({ reducer: { cart: cartReducer } });

export type RootState = ReturnType<typeof store.getState>;

export type AppDispatch = typeof store.dispatch;

import { CustomerRoute } from "../src/navigation/CustomerShell";

// Receive the OAuth return in the same customer navigation shell.
export default function Route() {
  return <CustomerRoute name="google-return" />;
}

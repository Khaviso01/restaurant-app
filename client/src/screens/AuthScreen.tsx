import { useState } from "react";
import { View } from "react-native";
import { useToast } from "../components/common/Toast";
import { Button } from "../components/common/Button";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Heading } from "../components/common/Heading";
import { Field } from "../components/common/Input";
import { Link } from "../components/common/Link";
import { T } from "../components/common/Typography";
import { CardPicker } from "../components/payment/CardPicker";
import { api } from "../services/api";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { Catalog, User } from "../types/models";
import { Navigate } from "../types/navigation";
import { message } from "../utils/errors";

// Shared authentication screen supporting customer registration
// and sign-in through a consistent application layout.
export function Auth({
  mode,
  catalog,
  go,
  onAuth,
}: {
  mode: string;
  catalog: Catalog;
  go: Navigate;
  onAuth: (t: string, u: User) => void;
}) {
  // Determine the active authentication mode.
  const register = mode === "register";
  const notify = useToast();

  // Initialise form fields and select the first available sandbox card.
  const [form, setForm] = useState({
    name: "",
    surname: "",
    phone: "",
    address: "",
    email: "",
    password: "",
    cardId: catalog.cards?.[0]?.id || "",
  });

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Update individual form fields while preserving existing values.
  const set = (key: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  // Handle authentication requests and guard against repeated submissions.
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError("");

    try {
      // Select the appropriate API endpoint and request payload.
      // Registration includes profile details and an optional test card,
      // while sign-in requires only email and password.
      const result = await api<{ token: string; user: User }>(
        register ? "/register" : "/login",
        undefined,
        "POST",
        register
          ? catalog.cards?.length
            ? form
            : { ...form, cardId: undefined }
          : { email: form.email, password: form.password },
      );

      // Notify the customer and pass the authenticated session to the application.
      notify(
        register ? "Account created successfully." : "Signed in successfully.",
      );
      onAuth(result.token, result.user);
    } catch (e) {
      // Present authentication errors inline and through toast notifications.
      setError(message(e));
      notify(message(e), "error");
    } finally {
      // Restore the submission state regardless of the request outcome.
      setBusy(false);
    }
  };

  return (
    <View
      style={[
        s.container,
        s.section,
        { maxWidth: 500, gap: 22, backgroundColor: color.canvas },
      ]}
    >
      {/* Adapt the heading and introductory message to the authentication mode. */}
      <Heading
        title={register ? "Create an account" : "Welcome back"}
        subtitle={
          register
            ? "Your next feast is one step away."
            : "Sign in to complete your order or manage your profile."
        }
      />

      <View style={{ gap: 16 }}>
        <ErrorBox message={error} />

        {/* Collect additional personal and delivery details during registration. */}
        {register && (
          <>
            <Field
              label="Name"
              value={form.name}
              onChangeText={(v) => set("name", v)}
              placeholder="First name"
              autoComplete="given-name"
            />
            <Field
              label="Surname"
              value={form.surname}
              onChangeText={(v) => set("surname", v)}
              placeholder="Last name"
              autoComplete="family-name"
            />
            <Field
              label="Contact number"
              value={form.phone}
              onChangeText={(v) => set("phone", v)}
              placeholder="Your contact number"
              keyboardType="phone-pad"
              autoComplete="tel"
            />
            <Field
              label="Delivery address"
              value={form.address}
              onChangeText={(v) => set("address", v)}
              placeholder="Street, suburb, city"
              autoComplete="street-address"
            />
          </>
        )}

        {/* Shared authentication credentials with appropriate
            keyboard, autocomplete, and password masking settings. */}
        <Field
          label="Email"
          value={form.email}
          onChangeText={(v) => set("email", v)}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholder="you@example.com"
        />
        <Field
          label="Password"
          value={form.password}
          onChangeText={(v) => set("password", v)}
          secureTextEntry
          autoComplete={register ? "new-password" : "current-password"}
          placeholder={
            register ? "At least 8 characters" : "Enter your password"
          }
        />

        {/* Show password guidance during registration or recovery during sign-in. */}
        {register ? (
          <T style={{ color: color.muted, fontSize: 12 }}>
            Use at least 8 characters and choose a unique password.
          </T>
        ) : (
          <View style={{ alignItems: "flex-end" }}>
            <Link
              label="Forgot password?"
              onPress={() => go("forgot-password")}
            />
          </View>
        )}

        {/* Enable sandbox card selection only when test cards are available. */}
        {register && !!catalog.cards?.length && (
          <CardPicker
            cards={catalog.cards}
            cardId={form.cardId}
            onSelect={(id) => set("cardId", id)}
          />
        )}

        {/* Display loading feedback and disable submission during API requests. */}
        <Button
          label={
            busy ? "Please wait…" : register ? "Create account" : "Sign in"
          }
          loading={busy}
          disabled={busy}
          onPress={submit}
        />

        {/* Allow customers to switch between registration and sign-in screens. */}
        <View style={{ alignItems: "center" }}>
          <Link
            label={
              register
                ? "Already registered? Sign in"
                : "New here? Create an account"
            }
            onPress={() => go(register ? "login" : "register")}
          />
        </View>
      </View>
    </View>
  );
}
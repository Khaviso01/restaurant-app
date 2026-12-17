import { useState } from "react";
import { Platform, View } from "react-native";
import { useToast } from "../components/common/Toast";
import { Button } from "../components/common/Button";
import { GoogleButton } from "../components/common/GoogleButton";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Heading } from "../components/common/Heading";
import { Field } from "../components/common/Input";
import { Link } from "../components/common/Link";
import { T } from "../components/common/Typography";
import { CardPicker } from "../components/payment/CardPicker";
import { api } from "../services/api";
import { startGoogle } from "../services/googleAuth";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { Catalog, User } from "../types/models";
import { Navigate } from "../types/navigation";
import { message } from "../utils/errors";

// Flat, shared sign-in and registration layout on the existing app canvas.
export function Auth({
  mode,
  catalog,
  go,
  onAuth,
  destination = "profile",
}: {
  mode: string;
  catalog: Catalog;
  go: Navigate;
  onAuth: (t: string, u: User) => void;
  destination?: string;
}) {
  // Use one form for both routes, with registration-only contact fields.
  const register = mode === "register";
  const notify = useToast();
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
  const [googleBusy, setGoogleBusy] = useState(false);
  const googleSignIn = async () => {
    if (busy || googleBusy) return;
    setGoogleBusy(true);
    setError("");
    try {
      await startGoogle(destination, register ? "register" : "login");
      if (Platform.OS !== "web") go("google-return");
    } catch (e) {
      setError(message(e));
    } finally {
      setGoogleBusy(false);
    }
  };
  // Update a single form field without replacing the remaining contact details.
  const set = (key: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));
  // Submit the active form and let the server validate account credentials.
  const submit = async () => {
    // Prevent duplicate sign-in or registration submissions.
    if (busy || googleBusy) return;
    setBusy(true);
    setError("");
    try {
      // Choose the matching authentication endpoint and pass the returned session to navigation.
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
      notify(
        register ? "Account created successfully." : "Signed in successfully.",
      );
      onAuth(result.token, result.user);
    } catch (e) {
      // Surface validation errors in the form without losing the entered details.
      setError(message(e));
      notify(message(e), "error");
    } finally {
      // Restore the action button after either a successful request or a failure.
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
        {catalog.googleAuth && (
          <>
            <GoogleButton loading={googleBusy} disabled={busy} onPress={googleSignIn} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={[s.line, { flex: 1 }]} />
              <T style={{ color: color.muted, fontSize: 12 }}>or continue with email</T>
              <View style={[s.line, { flex: 1 }]} />
            </View>
          </>
        )}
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
        {register && !!catalog.cards?.length && (
          <CardPicker
            cards={catalog.cards}
            cardId={form.cardId}
            onSelect={(id) => set("cardId", id)}
          />
        )}
        <Button
          label={
            busy ? "Please wait…" : register ? "Create account" : "Sign in"
          }
          loading={busy}
          disabled={busy || googleBusy}
          onPress={submit}
        />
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

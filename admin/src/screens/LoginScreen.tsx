import { useToast } from "../components/common/Toast";
import { useState } from "react";
import { Button } from "../components/common/Button";
import { View, Linking, Platform } from "react-native";
import { Link } from "../components/common/Link";
import { apiBase } from "../services/api";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Field } from "../components/common/Input";
import { api } from "../services/api";
import { User } from "../types/models";
import { errorText } from "../utils/errors";

// Administrator login screen with authentication,
// role validation, and password recovery navigation.
export function AdminLogin({
  onAuth,
}: {
  onAuth: (t: string, u: User) => void;
}) {
  const notify = useToast();

  // Manage login credentials, validation errors, and submission state.
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);

  // Authenticate the administrator while preventing duplicate submissions.
  const submit = async () => {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      const result = await api<{ token: string; user: User }>(
        "/login",
        undefined,
        "POST",
        { email, password },
      );

      // Restrict access through this login screen to administrator accounts.
      if (result.user.role !== "admin")
        throw new Error("This account is not an administrator.");

      // Pass authenticated user details and session token to the parent.
      onAuth(result.token, result.user);
    } catch (e) {
      setError(errorText(e));
      notify(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 16 }}>
      <ErrorBox message={error} />

      <Field
        label="Admin email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />

      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      {/* Open the password recovery page using platform-specific navigation. */}
      <View style={{ alignItems: "flex-end" }}>
        <Link
          label="Forgot password?"
          onPress={() => {
            const url = apiBase + "/forgot-password";
            if (Platform.OS === "web") window.location.assign(url);
            else Linking.openURL(url);
          }}
        />
      </View>

      {/* Disable the login button while authentication is in progress. */}
      <Button
        label={busy ? "Signing in…" : "Sign in as admin"}
        disabled={busy}
        onPress={() => submit()}
      />
    </View>
  );
}
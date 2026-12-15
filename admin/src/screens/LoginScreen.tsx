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

// Render login screen with typed properties.
export function AdminLogin({
  onAuth,
}: {
  onAuth: (t: string, u: User) => void;
}) {
  const notify = useToast();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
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
      if (result.user.role !== "admin")
        throw new Error("This account is not an administrator.");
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
      <Button
        label={busy ? "Signing in…" : "Sign in as admin"}
        disabled={busy}
        onPress={() => submit()}
      />
    </View>
  );
}

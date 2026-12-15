import { useLocalSearchParams } from "expo-router";
import { CheckCircle2, Mail, LockKeyhole } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { Button } from "../components/common/Button";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Heading } from "../components/common/Heading";
import { Field } from "../components/common/Input";
import { Link } from "../components/common/Link";
import { T } from "../components/common/Typography";
import { useToast } from "../components/common/Toast";
import { api } from "../services/api";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { Navigate } from "../types/navigation";
import { message } from "../utils/errors";

// Email request and reset are separate routes so secure email links open directly.
export function PasswordReset({
  reset = false,
  go,
  onReset,
}: {
  reset?: boolean;
  go: Navigate;
  onReset?: () => void;
}) {
  // Retrieve the one-time recovery token from the email link's route parameters.
  const { token } = useLocalSearchParams<{ token?: string }>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const notify = useToast();
  // Check that a reset link contains a valid token before showing the reset form.
  const validLink =
    !reset || (typeof token === "string" && /^[a-f0-9]{64}$/.test(token));
  const submit = async () => {
    if (busy) return;
    setError("");
    // Validate the new password and confirmation before sending a request.
    if (reset && (password.length < 8 || password !== confirm)) {
      setError(
        password.length < 8
          ? "Use at least 8 characters."
          : "Passwords do not match.",
      );
      return;
    }
    setBusy(true);
    try {
      // Send either a recovery email request or a password update through the appropriate endpoint.
      await api(
        reset ? "/reset-password" : "/forgot-password",
        undefined,
        "POST",
        reset ? { token, password } : { email },
      );
      setDone(true);
      // Return the customer to sign-in after a successful password change.
      if (reset) {
        onReset?.();
        notify("Password updated successfully.");
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  // Select the visual state for email recovery, password change or completion.
  const Icon = done ? CheckCircle2 : reset ? LockKeyhole : Mail;
  return (
    <View
      style={[
        s.container,
        s.section,
        { maxWidth: 500, gap: 22, backgroundColor: color.canvas },
      ]}
    >
      <View style={{ alignSelf: "flex-start" }}>
        <Link label="Back to sign in" onPress={() => go("login")} />
      </View>
      <View
        style={{
          width: 62,
          height: 62,
          borderRadius: 31,
          backgroundColor: done ? "#E1EEE6" : color.paper,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={30} color={done ? color.green : color.ink} />
      </View>
      <Heading
        title={
          done
            ? reset
              ? "Password updated"
              : "Check your inbox"
            : reset
              ? "Create a new password"
              : "Forgot your password?"
        }
        subtitle={
          done
            ? reset
              ? "Your password has been changed. Sign in again with your new password."
              : "If an account exists for this email, you’ll receive a secure reset link. Check your spam folder too."
            : reset
              ? "Choose a new password to secure your account."
              : "Enter your email address and we’ll send you a secure link to reset your password."
        }
      />
      {done ? (
        <>
          {!reset && (
            <T style={{ color: color.muted, lineHeight: 21 }}>
              The link expires in 30 minutes and can only be used once.
            </T>
          )}
          <Button label="Back to sign in" onPress={() => go("login")} />
          {!reset && (
            <Link
              label="Use a different email address"
              onPress={() => {
                setDone(false);
                setEmail("");
              }}
            />
          )}
        </>
      ) : !validLink ? (
        <>
          <ErrorBox message="This password reset link is invalid or incomplete." />
          <Button
            label="Request a new link"
            onPress={() => go("forgot-password")}
          />
        </>
      ) : (
        <View style={{ gap: 16 }}>
          <ErrorBox message={error} />
          {reset ? (
            <>
              <Field
                label="New password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="new-password"
                placeholder="At least 8 characters"
              />
              <Field
                label="Confirm password"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry
                autoComplete="new-password"
                placeholder="Repeat your new password"
              />
            </>
          ) : (
            <Field
              label="Email address"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              placeholder="you@example.com"
            />
          )}
          <Button
            label={
              busy
                ? "Please wait…"
                : reset
                  ? "Reset password"
                  : "Send reset link"
            }
            loading={busy}
            disabled={busy || (reset ? !password || !confirm : !email.trim())}
            onPress={submit}
          />
          {reset && (
            <Link
              label="Request a new reset link"
              onPress={() => go("forgot-password")}
            />
          )}
        </View>
      )}
    </View>
  );
}

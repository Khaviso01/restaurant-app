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

// Shared password recovery screen supporting email reset requests
// and password updates through dedicated reset routes.
export function PasswordReset({
  reset = false,
  go,
  onReset,
}: {
  reset?: boolean;
  go: Navigate;
  onReset?: () => void;
}) {
  // Extract the password reset token from the current route.
  const { token } = useLocalSearchParams<{ token?: string }>();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const notify = useToast();

  // Validate the reset token format before displaying the password form.
  const validLink =
    !reset || (typeof token === "string" && /^[a-f0-9]{64}$/.test(token));

  // Handle password recovery requests and password reset submissions.
  const submit = async () => {
    if (busy) return;
    setError("");

    // Enforce minimum password length and matching confirmation.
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
      // Select the appropriate endpoint and payload for the current mode.
      await api(
        reset ? "/reset-password" : "/forgot-password",
        undefined,
        "POST",
        reset ? { token, password } : { email },
      );

      setDone(true);

      // Notify the application after a successful password update.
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

  // Select a visual indicator based on the recovery stage.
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

      {/* Adapt the heading and instructions to the current recovery stage. */}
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

      {/* Render success feedback, invalid-link recovery, or the active form. */}
      {done ? (
        <>
          {!reset && (
            <T style={{ color: color.muted, lineHeight: 21 }}>
              The link expires in 30 minutes and can only be used once.
            </T>
          )}

          <Button label="Back to sign in" onPress={() => go("login")} />

          {/* Allow another reset request using a different email address. */}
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

          {/* Display masked password fields or an email recovery field. */}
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

          {/* Disable submission when required fields are empty or a request is active. */}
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

          {/* Provide a recovery option for expired or unusable reset links. */}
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
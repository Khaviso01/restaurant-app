import { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Button } from "../components/common/Button";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Heading } from "../components/common/Heading";
import { Field } from "../components/common/Input";
import { LoadingState } from "../components/common/LoadingState";
import { T } from "../components/common/Typography";
import { useToast } from "../components/common/Toast";
import { attachGoogleReceipt, clearGoogle, completeGoogle, GoogleFlow, GoogleResult, pendingGoogle } from "../services/googleAuth";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { User } from "../types/models";
import { Navigate } from "../types/navigation";
import { message } from "../utils/errors";

// Finish Google authentication on the normal application canvas, not in a separate card.
export function GoogleReturn({ go, onAuth }: {
  go: Navigate;
  onAuth: (token: string, user: User, created: boolean, destination: string) => void;
}) {
  const notify = useToast();
  const { receipt } = useLocalSearchParams<{ receipt?: string }>();
  const [flow, setFlow] = useState<GoogleFlow | null>(null);
  const [result, setResult] = useState<GoogleResult | null>(null);
  const [form, setForm] = useState({ name: "", surname: "", phone: "", address: "" });
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const active = useRef(true);
  const inFlight = useRef(false);
  // Avoid stale responses when the user cancels or leaves the return route.
  async function check(current: GoogleFlow, submit = false) {
    if (!current.receipt || inFlight.current || !active.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const next = await completeGoogle(current,
        submit && result?.status === "profile_required" ? { profile: form } :
        submit && result?.status === "link_required" ? { password } : undefined);
      if (!active.current) return;
      if (next.status === "complete") {
        await clearGoogle().catch(() => {});
        if (!active.current) return;
        notify(next.created ? "Account created successfully." : "Signed in successfully.");
        onAuth(next.token, next.user, next.created, current.destination);
      } else {
        setResult(next);
        if (next.status === "profile_required" && !submit)
          setForm((previous) => ({ ...previous, name: next.identity.name, surname: next.identity.surname }));
        if (next.status === "failed") setError("Google sign-in was cancelled or could not be completed. Please try again.");
      }
    } catch (e) {
      if (active.current) setError(message(e));
    } finally {
      inFlight.current = false;
      if (active.current) setBusy(false);
    }
  }
  useEffect(() => {
    active.current = true;
    pendingGoogle().then(async (saved) => {
      if (!active.current) return;
      if (!saved) { setError("No pending Google sign-in. Please start again."); setBusy(false); return; }
      // Require both the original app secret and the proof returned through Google's callback.
      const current = typeof receipt === "string" && /^[A-Za-z0-9_-]{43}$/.test(receipt)
        ? await attachGoogleReceipt(saved, receipt) : saved;
      if (!active.current) return;
      setFlow(current);
      if (Platform.OS === "web" && current.receipt && typeof window !== "undefined")
        window.history.replaceState(window.history.state, "", "/google-return");
      if (current.receipt) void check(current);
      else { setResult({ status: "pending" }); setBusy(false); }
    }).catch(() => { if (active.current) { setError("Unable to restore Google sign-in."); setBusy(false); } });
    return () => { active.current = false; };
  }, [receipt]);

  const set = (field: keyof typeof form, value: string) => setForm((old) => ({ ...old, [field]: value }));
  const cancel = async () => {
    active.current = false;
    await clearGoogle().catch(() => {});
    go(flow?.mode ?? "login");
  };
  const profile = result?.status === "profile_required";
  const link = result?.status === "link_required";
  return (
    <View style={[s.container, s.section, { maxWidth: 500, gap: 18, backgroundColor: color.canvas }]}>
      <Heading title={profile ? "Complete your details" : link ? "Connect your account" : "Google sign-in"}
        subtitle={profile ? "Add your contact and delivery details to finish creating your account."
          : link ? "An account already exists with this email. Confirm your password to connect Google securely."
          : "Finish signing in to Feasts at K."} />
      <ErrorBox message={error} />
      {profile && result.status === "profile_required" && (
        <View style={{ gap: 16 }}>
          <T style={{ color: color.muted }}>Google account: {result.identity.email}</T>
          <Field label="Name" value={form.name} onChangeText={(v) => set("name", v)} placeholder="First name" autoComplete="given-name" />
          <Field label="Surname" value={form.surname} onChangeText={(v) => set("surname", v)} placeholder="Last name" autoComplete="family-name" />
          <Field label="Contact number" value={form.phone} onChangeText={(v) => set("phone", v)} placeholder="Your contact number" keyboardType="phone-pad" autoComplete="tel" />
          <Field label="Delivery address" value={form.address} onChangeText={(v) => set("address", v)} placeholder="Street, suburb, city" autoComplete="street-address" />
        </View>
      )}
      {link && result.status === "link_required" && (
        <View style={{ gap: 16 }}>
          <T style={{ color: color.muted }}>{result.email}</T>
          <Field label="Existing account password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" placeholder="Enter your password" />
        </View>
      )}
      {(profile || link) && flow ? (
        <Button label={profile ? "Create account" : "Connect and sign in"} loading={busy} onPress={() => void check(flow, true)} />
      ) : busy ? <LoadingState label="Checking your Google account…" /> :
        flow && result?.status !== "failed" && (
          <>
            {result?.status === "pending" && <T style={s.muted}>Complete Google sign-in in your browser, then tap Open Feasts at K to return.</T>}
            {flow.receipt && <Button label="Check sign-in" onPress={() => void check(flow)} />}
          </>
        )}
      <Button label="Cancel" secondary disabled={busy && (profile || link)} onPress={() => void cancel()} />
    </View>
  );
}

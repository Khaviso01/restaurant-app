import { LockKeyhole } from "lucide-react-native";
import { useRef, useState } from "react";
import { View } from "react-native";
import { api } from "../../services/api";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { User } from "../../types/models";
import { message } from "../../utils/errors";
import { Button } from "../common/Button";
import { ErrorBox } from "../common/ErrorMessage";
import { Field } from "../common/Input";
import { useToast } from "../common/Toast";
import { T } from "../common/Typography";
import { AccountSection, accountSections } from "./accountSections";

// The API accepts the full profile. Start with the stored values and only edit the active section.
const profileValues = (user: User) => ({
  name: user.name,
  surname: user.surname,
  phone: user.phone,
  address: user.address,
});

export function ProfileSettingsForm({
  section,
  user,
  token,
  onUser,
  onDone,
  onBusyChange,
  wide,
}: {
  section: AccountSection;
  user: User;
  token: string;
  onUser: (user: User) => void;
  onDone: () => void;
  onBusyChange: (busy: boolean) => void;
  wide: boolean;
}) {
  // Start a separate form draft so unsaved edits do not change the account details.
  const [form, setForm] = useState(() => profileValues(user));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const notify = useToast();
  const saved = profileValues(user);
  // Track only the editable fields in the active section, excluding the login email.
  const fields: Array<keyof typeof saved> =
    section === "personal" ? ["name", "surname", "phone"] : ["address"];
  // Enable saving only when the active section differs from its stored values.
  const dirty = fields.some((key) => saved[key] !== form[key]);
  const set = (key: keyof typeof form, value: string) => {
    if (!inFlight.current) setForm((old) => ({ ...old, [key]: value }));
  };

  // Only submit when a field has changed. Prevent repeated requests while saving.
  const submit = async () => {
    if (inFlight.current || !dirty) return;
    inFlight.current = true;
    setBusy(true);
    onBusyChange(true);
    setError("");
    try {
      // Merge the active settings with the latest saved values from the other panels.
      const payload = { ...saved };
      fields.forEach((key) => {
        payload[key] = form[key];
      });
      // Replace the displayed profile with the validated response from the server.
      const updated = await api<User>("/profile", token, "PUT", payload);
      onUser(updated);
      setForm(profileValues(updated));
      notify("Profile updated successfully.");
      onDone();
    } catch (e) {
      setError(message(e));
      notify(message(e), "error");
    } finally {
      // Unlock the form and account navigation after the request finishes.
      inFlight.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  };

  return (
    <View
      style={{ flex: wide ? 1 : undefined, minWidth: 0, gap: 22 }}
      testID={`account-panel-${section}`}
    >
      <View style={{ gap: 7 }}>
        {wide && (
          <T
            weight="display"
            accessibilityRole="header"
            style={{ fontSize: 32, letterSpacing: 0.5 }}
          >
            {accountSections[section].title}
          </T>
        )}
        <T style={{ color: color.muted, lineHeight: 21, fontSize: 14 }}>
          {accountSections[section].description}
        </T>
      </View>
      <View style={s.line} />
      <ErrorBox message={error} />
      {section === "personal" && (
        <View style={{ gap: 18 }}>
          <View style={{ flexDirection: wide ? "row" : "column", gap: 16 }}>
            <View style={{ flex: wide ? 1 : undefined, minWidth: 0 }}>
              <Field
                label="Name"
                value={form.name}
                editable={!busy}
                onChangeText={(value) => set("name", value)}
              />
            </View>
            <View style={{ flex: wide ? 1 : undefined, minWidth: 0 }}>
              <Field
                label="Surname"
                value={form.surname}
                editable={!busy}
                onChangeText={(value) => set("surname", value)}
              />
            </View>
          </View>
          <Field
            label="Contact number"
            value={form.phone}
            editable={!busy}
            keyboardType="phone-pad"
            onChangeText={(value) => set("phone", value)}
          />
          <View style={{ gap: 9 }}>
            <Field
              label="Email"
              value={user.email}
              editable={false}
              accessibilityState={{ disabled: true }}
              style={{ backgroundColor: "#F7F6F3", color: color.muted }}
            />
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 7 }}
            >
              <LockKeyhole size={13} color={color.muted} />
              <T style={{ color: color.muted, fontSize: 12, flex: 1 }}>
                Your email is used to sign in and cannot be changed.
              </T>
            </View>
          </View>
        </View>
      )}
      {section === "delivery" && (
        <Field
          label="Delivery address"
          value={form.address}
          editable={!busy}
          multiline
          style={{ minHeight: 110, textAlignVertical: "top" }}
          onChangeText={(value) => set("address", value)}
        />
      )}
      {wide && <View style={{ flex: 1 }} />}
      <View
        style={{
          borderTopWidth: 1,
          borderColor: color.border,
          paddingTop: 20,
          flexDirection: "row",
          justifyContent: "flex-end",
          gap: 10,
        }}
      >
        {wide && dirty && (
          <Button
            label="Cancel"
            secondary
            disabled={busy}
            onPress={() => {
              setForm(profileValues(user));
              setError("");
            }}
            style={{
              borderRadius: 10,
              minWidth: 100,
              borderColor: color.border,
            }}
          />
        )}
        <Button
          label={busy ? "Saving…" : "Save changes"}
          loading={busy}
          disabled={busy || !dirty}
          onPress={submit}
          style={{
            borderRadius: 10,
            minHeight: 46,
            minWidth: wide ? 140 : undefined,
            flex: wide ? undefined : 1,
          }}
        />
      </View>
    </View>
  );
}

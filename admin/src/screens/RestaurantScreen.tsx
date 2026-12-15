import { useToast } from "../components/common/Toast";
import { useState } from "react";
import { Button } from "../components/common/Button";
import { CardBox } from "../components/common/Card";
import { ErrorBox } from "../components/common/ErrorMessage";
import { Heading } from "../components/common/Heading";
import { Field } from "../components/common/Input";
import { Restaurant } from "../types/models";
import { errorText } from "../utils/errors";

// Edit restaurant details and delivery settings through the administrative API.
export function RestaurantForm({
  restaurant,
  save,
}: {
  restaurant: Restaurant;
  save: (r: Restaurant) => Promise<void>;
}) {
  const notify = useToast();
  // Maintain a draft of the restaurant settings until staff save their changes.
  const [form, setForm] = useState(restaurant),
    [fee, setFee] = useState(String(restaurant.deliveryFee / 100)),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  // Preserve the form values until the API confirms the restaurant update.
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      // Convert the delivery fee entered in rand into the server's integer cents.
      await save({ ...form, deliveryFee: Math.round(Number(fee) * 100) });
    } catch (e) {
      setError(errorText(e));
      notify(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Heading
        title="Restaurant information"
        subtitle="These details are shared with the customer application."
      />
      <CardBox>
        <ErrorBox message={error} />
        {(
          [
            { key: "name", label: "Restaurant name" },
            { key: "tagline", label: "Hero headline" },
            { key: "description", label: "Restaurant description" },
            { key: "address", label: "Address" },
            { key: "phone", label: "Contact number" },
            { key: "email", label: "Contact email" },
            { key: "hours", label: "Opening hours" },
          ] as const
        ).map(({ key, label }) => (
          <Field
            key={key}
            label={label}
            value={form[key]}
            onChangeText={(v) => setForm((f) => ({ ...f, [key]: v }))}
            multiline={key === "description"}
          />
        ))}
        <Field
          label="Delivery fee (ZAR)"
          value={fee}
          onChangeText={setFee}
          keyboardType="decimal-pad"
        />
        <Button
          label={busy ? "Saving…" : "Save restaurant details"}
          disabled={busy}
          onPress={submit}
        />
      </CardBox>
    </>
  );
}

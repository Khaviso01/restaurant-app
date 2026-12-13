import { Modal, Pressable, View } from "react-native";
import { color } from "../../theme/tokens";
import { Button } from "./Button";
import { T } from "./Typography";

// Reusable confirmation modal for actions requiring explicit user approval.
// Dismissing or cancelling never executes the destructive action.
export function ConfirmModal({
  visible,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onCancel}
    >
      {/* Centre the modal and dim the background content. */}
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
          backgroundColor: "rgba(18,18,18,.46)",
        }}
      >
        {/* Allow users to dismiss the modal by tapping outside it. */}
        <Pressable
          accessibilityLabel="Dismiss confirmation"
          onPress={onCancel}
          style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }}
        />

        {/* Modal content with a bounded width for larger screens
            and modal accessibility support. */}
        <View
          accessibilityViewIsModal
          style={{
            width: "100%",
            maxWidth: 420,
            backgroundColor: "#fff",
            borderRadius: 22,
            padding: 24,
            gap: 14,
          }}
        >
          <T weight="semi" style={{ fontSize: 23, letterSpacing: -0.6 }}>
            {title}
          </T>
          <T style={{ color: color.muted, lineHeight: 22 }}>{description}</T>

          {/* Keep cancellation and confirmation actions separate
              to prevent accidental execution. */}
          <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
            <Button
              label="Cancel"
              secondary
              onPress={onCancel}
              style={{ flex: 1 }}
            />
            <Button
              label={confirmLabel}
              onPress={onConfirm}
              style={{ flex: 1, paddingHorizontal: 10 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
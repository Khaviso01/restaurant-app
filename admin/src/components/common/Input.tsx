import { useState } from "react";
import { Eye, EyeOff } from "lucide-react-native";
import { Pressable, TextInput, TextInputProps, View } from "react-native";
import { s } from "../../theme/styles";
import { color, font } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable input field supporting standard text entry and password visibility.
export function Field({
  label,
  style,
  secureTextEntry,
  ...props
}: TextInputProps & { label: string }) {
  // Track password visibility without modifying the entered value.
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <View style={{ gap: 7 }}>
      <T weight="medium">{label}</T>

      {/* Render a password field with an integrated visibility toggle. */}
      {secureTextEntry ? (
        <View
          style={[
            s.input,
            {
              flexDirection: "row",
              alignItems: "center",
              paddingVertical: 0,
              paddingRight: 4,
              gap: 6,
            },
          ]}
        >
          <TextInput
            {...props}
            accessibilityLabel={label}
            placeholderTextColor="#777771"
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              {
                flex: 1,
                minWidth: 0,
                minHeight: 46,
                fontSize: 14,
                fontFamily: font.regular,
                color: color.ink,
              },
              style,
            ]}
          />

          {/* Toggle password visibility with a dynamic accessibility label. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              (visible ? "Hide " : "Show ") + label.toLowerCase()
            }
            onPress={() => setVisible((v) => !v)}
            style={{
              width: 44,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon size={19} color={color.muted} />
          </Pressable>
        </View>
      ) : (
        // Standard text input with forwarded properties and shared styling.
        <TextInput
          {...props}
          accessibilityLabel={label}
          placeholderTextColor="#777771"
          style={[s.input, style]}
        />
      )}
    </View>
  );
}
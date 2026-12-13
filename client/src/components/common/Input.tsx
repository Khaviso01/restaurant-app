import { useState } from "react";
import { Eye, EyeOff } from "lucide-react-native";
import { Pressable, TextInput, TextInputProps, View } from "react-native";
import { s } from "../../theme/styles";
import { color, font } from "../../theme/tokens";
import { T } from "./Typography";

// Reusable input field supporting standard text and password inputs
// with consistent styling and accessibility support.
export function Field({
  label,
  style,
  secureTextEntry,
  ...props
}: TextInputProps & { label: string }) {
  // Manage password visibility without changing the entered value.
  const [visible, setVisible] = useState(false);

  // Switch the icon according to the current visibility state.
  const Icon = visible ? EyeOff : Eye;

  return (
    <View style={{ gap: 7 }}>
      <T weight="medium">{label}</T>

      {/* Render a password field with a visibility toggle when required. */}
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

            // Hide passwords by default and prevent automatic text corrections.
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
        // Render a standard text input with shared styles and custom overrides.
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
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react-native";
import { Pressable, TextInput, TextInputProps, View } from "react-native";
import { s } from "../../theme/styles";
import { color, font } from "../../theme/tokens";
import { T } from "./Typography";

// Password fields share a visibility toggle without changing the entered value.
export function Field({
  label,
  style,
  secureTextEntry,
  ...props
}: TextInputProps & { label: string }) {
  // Track password visibility locally so toggling never changes the form value.
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <View style={{ gap: 7 }}>
      <T weight="medium">{label}</T>
      {secureTextEntry ? (
        <View
          style={[
            // Reuse the input border and surface for the password toggle row.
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

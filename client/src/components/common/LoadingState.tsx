import { useEffect, useRef } from "react";
import { ActivityIndicator, Animated, Easing, View } from "react-native";
import { color } from "../../theme/tokens";
import { CardBox } from "./Card";
import { T } from "./Typography";

// Compact, branded loading indicator for initial application requests.
// Branded loading state with configurable spinner styling and supporting text.
export function LoadingState({
  label,
  detail,
  bare = false,
}: {
  label: string;
  detail?: string;
  bare?: boolean;
}) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={{
        alignItems: "center",
        gap: 12,
        paddingVertical: 12,
      }}
    >
      {/* Toggle the spinner background and border using the bare prop. */}
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: bare ? "transparent" : "#FFFFFF",
          borderWidth: bare ? 0 : 1,
          borderColor: color.border,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="small" color={color.ink} />
      </View>

      <T weight="medium" style={{ fontSize: 15 }}>
        {label}
      </T>

      {/* Display additional loading information when provided. */}
      {detail && (
        <T style={{ color: color.muted, textAlign: "center" }}>
          {detail}
        </T>
      )}
    </View>
  );
}

// Animated placeholders preserve the order layout while account data loads.
export function OrderSkeleton({
  label,
  compact = false,
}: {
  label: string;
  compact?: boolean;
}) {
  // Preserve the animated opacity value across component renders.
  const opacity = useRef(new Animated.Value(0.55)).current;

  // Create a continuous fade animation using the native animation driver.
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.55,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    pulse.start();

    // Stop the animation when the skeleton unmounts.
    return () => pulse.stop();
  }, [opacity]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={{ gap: 12 }}
    >
      <T style={{ color: color.muted }}>{label}</T>

      {/* Render two placeholders using either compact rows or full order cards. */}
      {[0, 1].map((index) =>
        compact ? (
          <Animated.View
            key={index}
            style={{
              opacity,
              minHeight: 76,
              paddingVertical: 14,
              borderBottomWidth: 1,
              borderColor: color.border,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flex: 1, gap: 8 }}>
              <View
                style={{
                  width: 100,
                  height: 16,
                  borderRadius: 5,
                  backgroundColor: "#E6E3DC",
                }}
              />

              <View
                style={{
                  width: 125,
                  height: 12,
                  borderRadius: 5,
                  backgroundColor: "#ECE9E3",
                }}
              />
            </View>

            <View
              style={{
                width: 68,
                height: 28,
                borderRadius: 8,
                backgroundColor: "#E6E3DC",
              }}
            />
          </Animated.View>
        ) : (
          <CardBox key={index}>
            <Animated.View style={{ opacity, gap: 14 }}>
              <View
                style={{
                  width: "45%",
                  height: 17,
                  borderRadius: 7,
                  backgroundColor: "#E6E3DC",
                }}
              />

              {/* Reserve space for the order image and item information. */}
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <View
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 12,
                    backgroundColor: "#E6E3DC",
                  }}
                />

                <View style={{ flex: 1, gap: 8 }}>
                  <View
                    style={{
                      width: "80%",
                      height: 14,
                      borderRadius: 7,
                      backgroundColor: "#E6E3DC",
                    }}
                  />

                  <View
                    style={{
                      width: "55%",
                      height: 11,
                      borderRadius: 6,
                      backgroundColor: "#ECE9E3",
                    }}
                  />
                </View>
              </View>

              <View
                style={{
                  height: 38,
                  borderRadius: 12,
                  backgroundColor: "#ECE9E3",
                }}
              />
            </Animated.View>
          </CardBox>
        ),
      )}
    </View>
  );
}
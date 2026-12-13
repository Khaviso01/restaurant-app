import { Pressable, View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Restaurant } from "../../types/models";
import { T } from "../common/Typography";
import { Logo } from "./Logo";

// Render footer with typed properties.
export function Footer({
    restaurant,
    go,
    attached = false,
}: {
    restaurant: Restaurant;
    go: (p: string) => void;
    attached?: boolean;
}) {
    const { wide, width } = useLayout();
    return (
        <View
            style={{
                backgroundColor: color.ink,
                paddingVertical: wide ? 60 : 36,
                paddingHorizontal: 24,
                marginTop: attached ? 0 : 36,
            }}
        >
            <View style={[s.container, { gap: wide ? 36 : 24 }]}>
                <View
                    style={{
                        flexDirection: wide ? "row" : "column",
                        justifyContent: "space-between",
                        gap: 24,
                    }}
                >
                    <View style={{ gap: 12, flex: 1 }}>
                        <Logo light />
                        <T style={{ color: "#B8B7B1", maxWidth: 320, lineHeight: 22 }}>
                            {restaurant.description}
                        </T>
                    </View>
                    <View style={{ flexDirection: "row", gap: 36, flexWrap: "wrap" }}>
                        <View style={{ gap: 10 }}>
                            <T weight="semi" style={{ color: "white" }}>
                                Explore
                            </T>
                            {["Home", "Menu", "Cart"].map((n) => (
                                <Pressable key={n} onPress={() => go(n.toLowerCase())}>
                                    <T style={{ color: "#B8B7B1" }}>{n}</T>
                                </Pressable>
                            ))}
                        </View>
                        <View style={{ gap: 10, maxWidth: 220 }}>
                            <T weight="semi" style={{ color: "white" }}>
                                Visit us
                            </T>
                            <T style={{ color: "#B8B7B1" }}>{restaurant.address}</T>
                            <T style={{ color: "#B8B7B1" }}>{restaurant.hours}</T>
                            {!!restaurant.phone && (
                                <T style={{ color: "#B8B7B1" }}>{restaurant.phone}</T>
                            )}
                        </View>
                    </View>
                </View>
                <View style={{ height: 1, backgroundColor: "#363636" }} />
                <T style={{ color: "#B8B7B1", fontSize: 12 }}>
                    © {new Date().getFullYear()} {restaurant.name}. Made for good food.
                </T>
                <T
                    weight="bold"
                    style={{
                        color: "#fff",
                        fontSize: Math.min(width * 0.115, 128),
                        letterSpacing: -Math.min(width * 0.006, 6),
                    }}
                >
                    {restaurant.name.toUpperCase()}.
                </T>
            </View>
        </View>
    );
}

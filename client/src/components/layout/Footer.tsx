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
           
        </View>
    );
}

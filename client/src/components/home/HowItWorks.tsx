import { PackageCheck, Search, ShoppingBag, Truck } from "lucide-react-native";
import { View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Heading } from "../common/Heading";
import { T } from "../common/Typography";

// Explain the ordering journey in four responsive steps.
export function HowItWorks() {
  const { wide } = useLayout();
  return (
    <View style={[s.section, { paddingVertical: 42 }]}>
      <View style={s.container}>
        <Heading title="How it works" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
          {[
            {
              Icon: Search,
              title: "Pick your food",
              desc: "Explore our freshly made menu.",
            },
            {
              Icon: ShoppingBag,
              title: "Make it yours",
              desc: "Choose sides, drinks and extras.",
            },
            {
              Icon: PackageCheck,
              title: "Packed with care",
              desc: "We prepare every order fresh.",
            },
            {
              Icon: Truck,
              title: "Delivered to you",
              desc: "Enjoy your feast at home.",
            },
          ].map(({ Icon, title, desc }) => (
            <View
              key={title}
              style={{
                width: wide ? "23%" : "46%",
                flexGrow: 1,
                gap: 10,
                paddingVertical: 12,
              }}
            >
              <View
                style={{
                  backgroundColor: color.ink,
                  padding: 12,
                  borderRadius: 12,
                  alignSelf: "flex-start",
                }}
              >
                <Icon color="white" size={21} />
              </View>
              <T weight="semi" style={{ fontSize: 16 }}>
                {title}
              </T>
              <T style={s.muted}>{desc}</T>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

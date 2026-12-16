import {
  PackageCheck,
  Search,
  ShoppingBag,
  Truck,
} from "lucide-react-native";
import { Image, StyleSheet, View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { s } from "../../theme/styles";
import { T } from "../common/Typography";

const background = require("../../../assets/how-it-works-bg.jpg");
const cream = "#FFF5E6";
const mutedCream = "#E3D9CD";

// Define the four steps of the ordering journey.
const steps = [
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
];

// Display responsive ordering steps over a full-width photograph.
export function HowItWorks() {
  const { wide, width } = useLayout();

  return (
    <View style={styles.section}>
      <Image
        source={background}
        resizeMode="cover"
        accessible={false}
        style={styles.backgroundImage}
      />

      <View
        style={[
          s.section,
          { paddingVertical: wide ? 64 : 40 },
        ]}
      >
        <View style={[s.container, styles.content]}>
          <T
            accessibilityRole="header"
            weight="display"
            style={{
              color: cream,
              fontSize: wide ? 36 : 30,
              letterSpacing: 0.5,
            }}
          >
            How it works
          </T>

          <View style={styles.grid}>
            {steps.map(({ Icon, title, desc }) => (
              <View
                key={title}
                style={[
                  styles.tile,
                  {
                    width: wide
                      ? "23%"
                      : width < 360
                        ? "100%"
                        : "46%",
                  },
                ]}
              >
                <Icon color={cream} size={25} />

                <T
                  weight="medium"
                  style={{
                    color: cream,
                    fontSize: 16,
                    textAlign: "center",
                  }}
                >
                  {title}
                </T>

                <T style={styles.description}>
                  {desc}
                </T>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Extend the photograph across the entire section.
  section: {
    width: "100%",
    position: "relative",
    backgroundColor: "#1D1712",
    overflow: "hidden",
  },

  // Darken the photograph consistently with the homepage hero.
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    opacity: 0.36,
  },

  content: {
    gap: 20,
  },

  // Allow the cards to wrap across smaller screens.
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },

  // Match the category tiles without borders or separate icon containers.
  tile: {
    backgroundColor: "rgba(19, 14, 10, 0.32)",
    borderRadius: 14,
    paddingVertical: 24,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    flexGrow: 1,
  },

  description: {
    color: mutedCream,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
  },
});
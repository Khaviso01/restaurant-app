import { Download } from "lucide-react-native";
import { useRef, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { downloadAndroidApp } from "../../services/downloadService";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { Button } from "../common/Button";
import { useToast } from "../common/Toast";
import { T } from "../common/Typography";

// A branded phone preview uses a real screen capture of the Feasts at K menu.
function PhonePreview({ wide }: { wide: boolean }) {
  // Scale the screenshot and phone dimensions together for small and large screens.
  const phoneWidth = wide ? 270 : 224;
  const screenWidth = phoneWidth - 18;
  const scale = screenWidth / 375;
  const preview = require("../../../assets/app-preview.png");
  // The original menu screenshot contains an obsolete eyebrow between rows 90 and 120.
  // Display the header and menu content without that strip, preserving the original photos.
  const headerEnd = 90;
  const menuStart = 120;
  const imageStyle = { width: screenWidth, height: 812 * scale };
  return (
    <View
      style={[
        styles.preview,
        { height: wide ? 440 : 295, flex: wide ? 1 : undefined },
      ]}
      pointerEvents="none"
    >
      <View
        style={[
          styles.halo,
          { width: wide ? 380 : 280, height: wide ? 380 : 280 },
        ]}
      />
      <View style={[styles.phone, { width: phoneWidth }]}>
        <View style={styles.phoneTop}>
          <View style={styles.speaker} />
        </View>
        <View
          accessibilityLabel="Preview of the Feasts at K mobile menu"
          style={{ backgroundColor: color.canvas }}
        >
          <View style={{ height: headerEnd * scale, overflow: "hidden" }}>
            <Image source={preview} resizeMode="contain" style={imageStyle} />
          </View>
          <View
            style={{ height: (812 - menuStart) * scale, overflow: "hidden" }}
          >
            <Image
              source={preview}
              resizeMode="contain"
              style={[imageStyle, { marginTop: -menuStart * scale }]}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

// The website promotes the Android release before the footer, not inside the installed app.
export function AppDownloadSection() {
  const { wide, width } = useLayout();
  const notify = useToast();
  // Guard the download request against rapid repeated presses.
  const pending = useRef(false);
  const [downloading, setDownloading] = useState(false);

  // Check APK availability before starting a browser download and report failures.
  async function onDownload() {
    if (pending.current) return;
    pending.current = true;
    setDownloading(true);
    try {
      await downloadAndroidApp();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to download the app. Please try again.",
        "error",
      );
    } finally {
      pending.current = false;
      setDownloading(false);
    }
  }

  return (
    <View
      style={styles.section}
      accessibilityLabel="Download the Feasts at K app"
    >
      <View
        style={[
          s.container,
          styles.inner,
          { flexDirection: wide ? "row" : "column" },
        ]}
      >
        <View
          style={[
            styles.copy,
            {
              flex: wide ? 1 : undefined,
              paddingHorizontal: wide ? 24 : 0,
              paddingTop: wide ? 48 : 36,
              paddingBottom: wide ? 48 : 12,
            },
          ]}
        >
          <T
            weight="display"
            accessibilityRole="header"
            style={{
              color: "#FFFFFF",
              fontSize: wide ? 64 : width < 360 ? 38 : 46,
              letterSpacing: 0.5,
              lineHeight: wide ? 66 : width < 360 ? 42 : 48,
            }}
          >
            Your next feast.{"\n"}In your pocket.
          </T>
          <T style={styles.description}>
            All your favourite meals, just a tap away. Get the Feasts at K app
            and order wherever you are.
          </T>
          <View style={{ alignSelf: wide ? "flex-start" : "stretch", gap: 10 }}>
            <Button
              label={
                downloading ? "Preparing download…" : "Download Android APK"
              }
              onPress={onDownload}
              loading={downloading}
              disabled={downloading}
              icon={<Download size={18} color={color.ink} />}
              style={{
                backgroundColor: "#FFFFFF",
                minHeight: 54,
                borderRadius: 12,
              }}
              secondary
            />
            <T style={{ color: "#B9B9B5", fontSize: 12 }}>
              Android devices · Direct APK download
            </T>
          </View>
        </View>
        <PhonePreview wide={wide} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: "#242523",
    marginTop: 36,
    paddingHorizontal: 24,
    overflow: "hidden",
  },
  inner: { alignItems: "stretch", overflow: "hidden" },
  copy: { minWidth: 0, justifyContent: "center", gap: 19 },
  description: {
    color: "#D2D2CE",
    fontSize: 16,
    lineHeight: 25,
    maxWidth: 430,
  },
  preview: {
    minWidth: 0,
    position: "relative",
    alignItems: "center",
    overflow: "hidden",
    justifyContent: "flex-start",
    paddingTop: 24,
  },
  halo: {
    position: "absolute",
    top: 35,
    borderRadius: 999,
    backgroundColor: "#30312D",
  },
  phone: {
    borderRadius: 34,
    borderWidth: 2,
    borderColor: "#797B72",
    backgroundColor: "#101110",
    padding: 7,
    overflow: "hidden",
    shadowColor: "#000",
    shadowRadius: 22,
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 8 },
  },
  phoneTop: {
    height: 22,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: color.canvas,
    justifyContent: "center",
    alignItems: "center",
  },
  speaker: {
    width: 54,
    height: 5,
    borderRadius: 8,
    backgroundColor: "#171717",
  },
});

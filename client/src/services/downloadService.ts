import { Linking } from "react-native";

const APK_DOWNLOAD_URL =
  "https://drive.google.com/drive/u/0/folders/17yjF4PPLlApjzZhpS8lQSAkYc8sJUTyj";

// Redirect users to the Google Drive folder containing the Android APK.
export async function downloadAndroidApp(): Promise<void> {
  await Linking.openURL(APK_DOWNLOAD_URL);
}
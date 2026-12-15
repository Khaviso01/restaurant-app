# Android application download

Place your signed Android release APK in this folder with this exact filename:

```
downloads/feasts-at-k.apk
```

The client website's **Download Android APK** button downloads it from
`/downloads/feasts-at-k.apk`. The server streams the file as an attachment
and returns a clear 404 until it exists. No APK or placeholder binary is
included in this repository.

Build the APK with the published API origin in `EXPO_PUBLIC_API_URL` so the
installed app can reach the same backend from another Android device.
The APK must be signed and suitable for distribution.

Deploy the folder with the server (the Dockerfile includes it). Replace
the APK at the same path when publishing a new version. Large binaries
may be better hosted on release storage; keep this folder for the direct
download workflow. The download is for Android, not iOS.

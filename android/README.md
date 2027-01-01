# AVS AI Android wrapper

This Android Studio project opens the deployed AVS AI HTTPS site in a native WebView. It does not contain the OpenAI API key; that key belongs only in the deployed server's secret environment.

## Build the APK

1. Deploy the AVS AI server and copy its HTTPS URL.
2. Replace `AVS_WEB_URL` in `gradle.properties` with that URL.
3. Open this `android` directory in Android Studio and let it sync the Android Gradle Plugin and Android SDK.
4. Choose **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

Android Studio writes the debug APK to `app/build/outputs/apk/debug/app-debug.apk`. The current placeholder URL is intentional; the app will show setup guidance until you replace it with the deployed HTTPS URL.

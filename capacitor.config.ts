import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Android shell configuration.
 *
 * `appId` is the Play package name and can never be changed after the first
 * upload, so pick the final one before you publish. `webDir` points at the
 * normal production build — Capacitor copies it into the APK, so the game runs
 * from local files with no network dependency.
 */
const config: CapacitorConfig = {
  appId: 'com.yaguana.dennyandneander',
  appName: 'Denny & Neander',
  webDir: 'dist',
  android: {
    // The game draws its own background; letting the webview show through
    // avoids a white flash between the splash and the first frame.
    backgroundColor: '#17110d',
    // Nothing in this game loads remote content, so cleartext stays off.
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      backgroundColor: '#17110d',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
  },
};

export default config;

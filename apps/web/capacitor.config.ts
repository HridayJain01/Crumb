import type { CapacitorConfig } from '@capacitor/cli';

/*
 * Crumb for Android: a native shell around the live web app, so it can read Health Connect.
 * It loads the deployed site, so web updates reach the app without a reinstall.
 */
const config: CapacitorConfig = {
  appId: 'app.crumb.journal',
  appName: 'Crumb',
  webDir: 'dist',
  // CAP_SERVER_URL points a test build at a local dev server (e.g. http://localhost:5174 with
  // `adb reverse`); release builds leave it unset.
  server: process.env.CAP_SERVER_URL
    ? { url: process.env.CAP_SERVER_URL, cleartext: true, androidScheme: 'https' }
    : { url: 'https://crumb-iota.vercel.app', androidScheme: 'https' },
  android: { backgroundColor: '#f3f5f7' },
  // Meal reminders: Crumb's cookie (res/drawable/ic_stat_crumb.xml), tinted warm orange.
  plugins: { LocalNotifications: { smallIcon: 'ic_stat_crumb', iconColor: '#E8A04A' } },
};

export default config;

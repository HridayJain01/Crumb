import type { CapacitorConfig } from '@capacitor/cli';

/*
 * Crumb for Android: a native shell around the live web app, so it can read Health Connect.
 * It loads the deployed site, so web updates reach the app without a reinstall.
 */
const config: CapacitorConfig = {
  appId: 'app.crumb.journal',
  appName: 'Crumb',
  webDir: 'dist',
  server: { url: 'https://crumb-iota.vercel.app', androidScheme: 'https' },
  android: { backgroundColor: '#f3f5f7' },
};

export default config;

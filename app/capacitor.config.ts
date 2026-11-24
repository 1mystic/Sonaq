import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.resona.vocalcoach',
  appName: 'Resona',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
  server: {
    // Serve the WebView from https://localhost so getUserMedia (mic) has a secure context.
    androidScheme: 'https',
  },
};

export default config;

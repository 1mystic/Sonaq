import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.sonaq.vocalcoach',
  appName: 'Sonaq',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
  plugins: {
    FirebaseAuthentication: { skipNativeAuth: true, providers: ['google.com'] },
  },
  server: {
    // Serve the WebView from https://localhost so getUserMedia (mic) has a secure context.
    androidScheme: 'https',
  },
};

export default config;

/** Firebase web config, injected at build time from env (never committed). See .env.example. */
const env = import.meta.env
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string,
  appId: env.VITE_FIREBASE_APP_ID as string,
}
/** True when the build was configured with Firebase credentials. Without them the app runs local-only. */
export const firebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)

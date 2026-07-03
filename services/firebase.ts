import { initializeApp, getApps, getApp } from "firebase/app"
import { initializeAuth, getAuth } from "firebase/auth"
// @ts-ignore
import { getReactNativePersistence } from "firebase/auth"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { Platform } from "react-native"

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
}

export const isConfigured = !!(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId
)

if (!isConfigured) {
  console.warn(
    "[Firebase] ALERTA: As variáveis de ambiente do Firebase não estão configuradas no seu arquivo .env! O login simulará as contas reais com fins de desenvolvimento."
  )
}

let app: any = null
let auth: any = null

if (isConfigured) {
  app = getApps().length === 0
    ? initializeApp(firebaseConfig)
    : getApp()

  if (Platform.OS === "web") {
    auth = getAuth(app)
  } else {
    try {
      auth = initializeAuth(app, {
        // @ts-ignore
        persistence: getReactNativePersistence(AsyncStorage),
      })
    } catch {
      auth = getAuth(app)
    }
  }
}

export { auth }
export default app
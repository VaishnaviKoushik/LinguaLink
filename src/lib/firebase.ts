import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const firebaseConfigString = process.env.NEXT_PUBLIC_FIREBASE_CONFIG;
let firebaseConfig;

try {
  if (firebaseConfigString) {
    firebaseConfig = JSON.parse(firebaseConfigString);
  }
} catch (e) {
  console.error("Could not parse NEXT_PUBLIC_FIREBASE_CONFIG. Make sure it's a valid JSON string.", e);
}

const app: FirebaseApp | undefined = firebaseConfig ? (!getApps().length ? initializeApp(firebaseConfig) : getApp()) : undefined;

const auth: Auth | undefined = app ? getAuth(app) : undefined;
const db: Firestore | undefined = app ? getFirestore(app) : undefined;

export { app, auth, db };

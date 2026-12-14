import { getApp, getApps, initializeApp } from "firebase/app";
import {
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  inMemoryPersistence,
  initializeAuth,
  signInWithPopup,
  signOut,
  type Auth,
} from "firebase/auth";

/**
 * Firebase is used ONLY to prove Google identity once, at sign-in.
 * Persistence is in-memory and we sign out of Firebase straight after
 * exchanging the ID token, so no long-lived Firebase credentials sit in
 * IndexedDB/localStorage. Our own server session is the source of truth.
 *
 * This module is loaded lazily (dynamic import) so the Firebase SDK isn't
 * part of the main bundle for shoppers who never sign in.
 */
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let authInstance: Auth | undefined;

function firebaseAuth(): Auth {
  if (authInstance) return authInstance;
  const app = getApps().length ? getApp() : initializeApp(config);
  authInstance = initializeAuth(app, {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  return authInstance;
}

export class GoogleSignInCancelled extends Error {}

/** Opens the Google popup and returns a fresh Firebase ID token. */
export async function getGoogleIdToken(): Promise<string> {
  const auth = firebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    const credential = await signInWithPopup(auth, provider);
    return await credential.user.getIdToken(/* forceRefresh */ true);
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      throw new GoogleSignInCancelled("Sign-in was cancelled");
    }
    if (code === "auth/popup-blocked") {
      throw new Error("Your browser blocked the sign-in popup. Allow popups and try again.");
    }
    throw new Error("Google sign-in failed. Please try again.");
  } finally {
    // Drop Firebase's own session; we only needed the one ID token.
    await signOut(auth).catch(() => undefined);
  }
}

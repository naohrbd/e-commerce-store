import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { getEnv } from "@/env";
import { unauthorized } from "@/lib/server/http";

function adminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  const env = getEnv();
  return initializeApp({
    credential: cert({
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey: env.FIREBASE_PRIVATE_KEY,
    }),
  });
}

/** A Google sign-in must have completed within this window to be exchanged. */
const MAX_AUTH_AGE_SECONDS = 5 * 60;

/**
 * Verifies a Firebase ID token and enforces our login policy:
 *  - signature, audience, issuer and expiry (Admin SDK)
 *  - not revoked (checkRevoked = true)
 *  - Google is the sign-in provider
 *  - the email is verified
 *  - the sign-in is recent, so a leaked older ID token can't be exchanged
 */
export async function verifyGoogleIdToken(idToken: string): Promise<DecodedIdToken> {
  let decoded: DecodedIdToken;
  try {
    decoded = await getAuth(adminApp()).verifyIdToken(idToken, true);
  } catch (err) {
    // Log the reason (never the token) so failures are diagnosable in server logs,
    // e.g. bad service-account credentials vs. an expired/forged token.
    const e = err as { code?: string; message?: string };
    console.warn(`[auth] Firebase ID token rejected: ${e.code ?? "unknown"} — ${e.message?.slice(0, 200) ?? ""}`);
    throw unauthorized("invalid_id_token", "Google sign-in could not be verified");
  }

  if (decoded.firebase.sign_in_provider !== "google.com") {
    throw unauthorized("unsupported_provider", "Only Google sign-in is supported");
  }
  if (!decoded.email || !decoded.email_verified) {
    throw unauthorized("email_unverified", "Your Google email address is not verified");
  }
  if (Date.now() / 1000 - decoded.auth_time > MAX_AUTH_AGE_SECONDS) {
    throw unauthorized("stale_sign_in", "Sign-in expired, please try again");
  }
  return decoded;
}

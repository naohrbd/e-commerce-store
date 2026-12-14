import "server-only";
import { ObjectId } from "mongodb";
import { collections } from "@/lib/server/mongodb";
import {
  formatRefreshToken,
  generateRefreshSecret,
  hashSecret,
  parseRefreshToken,
  safeEqualHex,
  signAccessToken,
} from "@/lib/server/tokens";
import type { SessionDoc, UserDoc } from "@/lib/server/db-types";

/** Sliding idle timeout: unused for this long → signed out. */
const IDLE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Absolute lifetime: re-authenticate with Google after this, no matter what. */
const ABSOLUTE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/**
 * After a rotation, the previous refresh token is still honoured for this long
 * (without issuing a new cookie). Several tabs often refresh at the same
 * moment; without a grace window the losers would look like token theft.
 */
const ROTATION_GRACE_MS = 20 * 1000;

export interface IssuedSession {
  accessToken: string;
  accessTokenExpiresAt: number;
  /** null when served from the grace window: the browser already has the newer cookie. */
  refreshToken: string | null;
  refreshExpiresAt: Date;
  user: UserDoc;
}

interface Meta {
  userAgent: string | null;
  ip: string | null;
}

export async function createSession(user: UserDoc, meta: Meta): Promise<IssuedSession> {
  const { sessions } = await collections();
  const now = new Date();
  const secret = generateRefreshSecret();
  const absoluteExpiresAt = new Date(now.getTime() + ABSOLUTE_TTL_MS);

  const doc: SessionDoc = {
    _id: new ObjectId(),
    userId: user._id,
    tokenHash: hashSecret(secret),
    prevTokenHash: null,
    rotatedAt: null,
    createdAt: now,
    lastUsedAt: now,
    idleExpiresAt: new Date(now.getTime() + IDLE_TTL_MS),
    absoluteExpiresAt,
    revokedAt: null,
    revokedReason: null,
    userAgent: meta.userAgent?.slice(0, 300) ?? null,
    ip: meta.ip,
  };
  await sessions.insertOne(doc);

  const access = await signAccessToken({
    userId: user._id.toHexString(),
    sessionId: doc._id.toHexString(),
    role: user.role,
  });
  return {
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt,
    refreshToken: formatRefreshToken(doc._id.toHexString(), secret),
    refreshExpiresAt: absoluteExpiresAt,
    user,
  };
}

export type RotateResult =
  | { ok: true; session: IssuedSession }
  | { ok: false; reason: "invalid" | "expired" | "revoked" | "reuse_detected" | "user_disabled" };

/**
 * Refresh-token rotation with reuse detection:
 *   current token  → atomically swap in a new secret, return new pair
 *   previous token → within grace window: new access token only
 *                  → outside grace window: treat as stolen, revoke session
 *   anything else  → reject
 */
export async function rotateSession(rawToken: string | null): Promise<RotateResult> {
  const parsed = parseRefreshToken(rawToken);
  if (!parsed) return { ok: false, reason: "invalid" };

  const { sessions, users } = await collections();
  const sessionId = new ObjectId(parsed.sessionId);
  const presentedHash = hashSecret(parsed.secret);

  for (let attempt = 0; attempt < 2; attempt++) {
    const now = new Date();
    const session = await sessions.findOne({ _id: sessionId });
    if (!session) return { ok: false, reason: "invalid" };
    if (session.revokedAt) return { ok: false, reason: "revoked" };
    if (session.idleExpiresAt <= now || session.absoluteExpiresAt <= now) {
      await revokeSession(sessionId, "expired");
      return { ok: false, reason: "expired" };
    }

    const user = await users.findOne({ _id: session.userId });
    if (!user || user.disabled) {
      await revokeSession(sessionId, "user_disabled");
      return { ok: false, reason: "user_disabled" };
    }

    if (safeEqualHex(session.tokenHash, presentedHash)) {
      const newSecret = generateRefreshSecret();
      const idleExpiresAt = new Date(
        Math.min(now.getTime() + IDLE_TTL_MS, session.absoluteExpiresAt.getTime()),
      );
      // Compare-and-swap on the current hash: only one concurrent caller wins.
      const updated = await sessions.findOneAndUpdate(
        { _id: sessionId, tokenHash: presentedHash, revokedAt: null },
        {
          $set: {
            tokenHash: hashSecret(newSecret),
            prevTokenHash: presentedHash,
            rotatedAt: now,
            lastUsedAt: now,
            idleExpiresAt,
          },
        },
      );
      if (!updated) continue; // lost the race — re-evaluate, we'll land in the grace branch

      const access = await signAccessToken({
        userId: user._id.toHexString(),
        sessionId: parsed.sessionId,
        role: user.role,
      });
      return {
        ok: true,
        session: {
          accessToken: access.token,
          accessTokenExpiresAt: access.expiresAt,
          refreshToken: formatRefreshToken(parsed.sessionId, newSecret),
          refreshExpiresAt: session.absoluteExpiresAt,
          user,
        },
      };
    }

    const withinGrace =
      session.prevTokenHash !== null &&
      session.rotatedAt !== null &&
      now.getTime() - session.rotatedAt.getTime() < ROTATION_GRACE_MS &&
      safeEqualHex(session.prevTokenHash, presentedHash);

    if (withinGrace) {
      const access = await signAccessToken({
        userId: user._id.toHexString(),
        sessionId: parsed.sessionId,
        role: user.role,
      });
      return {
        ok: true,
        session: {
          accessToken: access.token,
          accessTokenExpiresAt: access.expiresAt,
          refreshToken: null,
          refreshExpiresAt: session.absoluteExpiresAt,
          user,
        },
      };
    }

    // A retired token was replayed: someone holds a copy. Kill the whole session.
    console.warn(`[auth] refresh token reuse detected for session ${parsed.sessionId}`);
    await revokeSession(sessionId, "reuse_detected");
    return { ok: false, reason: "reuse_detected" };
  }
  return { ok: false, reason: "invalid" };
}

export async function revokeSession(sessionId: ObjectId, reason: string) {
  const { sessions } = await collections();
  await sessions.updateOne(
    { _id: sessionId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } },
  );
}

export async function revokeSessionByToken(rawToken: string | null, reason: string) {
  const parsed = parseRefreshToken(rawToken);
  if (!parsed) return;
  const { sessions } = await collections();
  // Require the secret to match so a guessed session id can't log someone out.
  const session = await sessions.findOne({ _id: new ObjectId(parsed.sessionId) });
  const hash = hashSecret(parsed.secret);
  if (
    session &&
    (safeEqualHex(session.tokenHash, hash) ||
      (session.prevTokenHash !== null && safeEqualHex(session.prevTokenHash, hash)))
  ) {
    await revokeSession(session._id, reason);
  }
}

export async function revokeAllSessions(userId: ObjectId, reason: string) {
  const { sessions } = await collections();
  await sessions.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } },
  );
}

/** Used for privileged operations: the access token alone isn't enough. */
export async function isSessionActive(sessionId: string) {
  const { sessions } = await collections();
  const now = new Date();
  const session = await sessions.findOne(
    { _id: new ObjectId(sessionId), revokedAt: null, absoluteExpiresAt: { $gt: now } },
    { projection: { _id: 1 } },
  );
  return session !== null;
}

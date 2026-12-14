import { SignJWT, jwtVerify } from "jose";

/**
 * Stateless signed session token (HS256 JWT) stored in an httpOnly cookie.
 * Edge-compatible so it can be verified in middleware. The user record is
 * still re-loaded from the database on every server request (see session.ts),
 * so deactivated users and role changes take effect immediately.
 */

export const SESSION_COOKIE = "alba_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // one 12-hour shift

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be set (at least 16 characters).");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(userId: number): Promise<string> {
  return new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secretKey());
}

export async function verifySessionToken(token: string | undefined): Promise<number | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    return typeof payload.uid === "number" ? payload.uid : null;
  } catch {
    return null;
  }
}

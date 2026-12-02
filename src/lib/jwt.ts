// Edge-safe JWT helpers (used by proxy.ts and the session module).
import { SignJWT, jwtVerify } from "jose";

export type TokenPayload = { sub: string; kind: "staff" | "customer" };

export const STAFF_COOKIE = "erp_session";
export const CUSTOMER_COOKIE = "shop_session";
export const SESSION_HOURS = 8;

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return new TextEncoder().encode(secret);
}

export async function signToken(payload: TokenPayload, hours = SESSION_HOURS) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${hours}h`)
    .sign(key());
}

export async function verifyToken(token: string | undefined): Promise<TokenPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return payload as unknown as TokenPayload;
  } catch {
    return null;
  }
}

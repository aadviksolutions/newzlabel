import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { dbOne, dbQuery } from "./db";

export const SESSION_COOKIE_NAME = "nl_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  preferred_language: "en" | "hi";
  role_slug: string;
  role_name: string;
  permissions: string[];
  is_active: boolean;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("JWT_SECRET environment variable must be configured with at least 16 characters.");
  }
  return new TextEncoder().encode(secret);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash.startsWith("scrypt:")) return false;
  const [, salt, originalHex] = storedHash.split(":");
  if (!salt || !originalHex) return false;
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  const originalBuffer = Buffer.from(originalHex, "hex");
  if (derivedBuffer.length !== originalBuffer.length) return false;
  return crypto.timingSafeEqual(derivedBuffer, originalBuffer);
}

export async function signSessionToken(payload: {
  sub: string;
  email: string;
  role: string;
}): Promise<string> {
  return new SignJWT({ email: payload.email, role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<{ sub: string; email: string; role: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || typeof payload.email !== "string" || typeof payload.role !== "string") {
      return null;
    }
    return { sub: payload.sub, email: payload.email, role: payload.role };
  } catch {
    return null;
  }
}

async function loadCurrentUser(throwOnDbError: boolean): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const decoded = await verifySessionToken(token);
  if (!decoded) return null;

  try {
    const userRow = await dbOne<{
      id: string;
      email: string;
      full_name: string;
      avatar_url: string | null;
      preferred_language: "en" | "hi";
      role_id: string;
      role_slug: string;
      role_name: string;
      is_active: boolean;
    }>(
      `SELECT u.id, u.email, u.full_name, u.avatar_url, u.preferred_language,
              u.role_id, r.slug AS role_slug, r.name AS role_name, u.is_active
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.id = $1 AND u.is_active = TRUE
       LIMIT 1`,
      [decoded.sub]
    );

    if (!userRow) return null;

    const permRows = await dbQuery<{ key: string }>(
      `SELECT p.key
       FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.role_id = $1`,
      [userRow.role_id]
    );

    return {
      id: userRow.id,
      email: userRow.email,
      full_name: userRow.full_name,
      avatar_url: userRow.avatar_url,
      preferred_language: userRow.preferred_language,
      role_slug: userRow.role_slug,
      role_name: userRow.role_name,
      permissions: permRows.rows.map((r) => r.key),
      is_active: userRow.is_active,
    };
  } catch (err) {
    if (throwOnDbError) throw err;
    return null;
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    return await loadCurrentUser(false);
  } catch {
    return null;
  }
}

export async function getCurrentUserStrict(): Promise<AuthUser | null> {
  return loadCurrentUser(true);
}

export function hasPermission(user: AuthUser | null, permKey: string): boolean {
  if (!user || !user.is_active) return false;
  if (user.role_slug === "super_admin") return true;
  return user.permissions.includes(permKey);
}

export function isStaffRole(roleSlug: string): boolean {
  return roleSlug !== "reader";
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  const hdrs = await headers();
  const forwardedProto = hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const originOrReferer = hdrs.get("origin") || hdrs.get("referer") || "";
  const host = (hdrs.get("x-forwarded-host") || hdrs.get("host") || "").toLowerCase();
  const isLocalHost =
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("0.0.0.0") ||
    /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[0-1])\./.test(host);
  const isHttps =
    forwardedProto === "https" ||
    originOrReferer.startsWith("https://") ||
    (!isLocalHost &&
      process.env.NODE_ENV === "production" &&
      (process.env.NEXT_PUBLIC_SITE_URL || "").startsWith("https://"));

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function logActivity(params: {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  try {
    await dbQuery(
      `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details_json, ip_address)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
      [
        params.userId ?? null,
        params.action,
        params.entityType,
        params.entityId ?? null,
        JSON.stringify(params.details ?? {}),
        params.ipAddress ?? null,
      ]
    );
  } catch (err) {
    console.error("Failed to write activity log:", err);
  }
}

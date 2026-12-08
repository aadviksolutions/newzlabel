import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbOne, dbQuery } from "@/lib/db";
import {
  logActivity,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const limit = checkRateLimit(`login:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide a valid email and password." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await dbOne<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      is_active: boolean;
      role_slug: string;
      role_name: string;
    }>(
      `SELECT u.id, u.email, u.password_hash, u.full_name, u.is_active,
              r.slug AS role_slug, r.name AS role_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE LOWER(u.email) = $1
       LIMIT 1`,
      [email]
    );

    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      return NextResponse.json(
        { error: "This account has been deactivated." },
        { status: 403 }
      );
    }

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      role: user.role_slug,
    });
    await setSessionCookie(token);

    await dbQuery(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);
    await logActivity({
      userId: user.id,
      action: "auth.login",
      entityType: "user",
      entityId: user.id,
      ipAddress: ip,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role_slug: user.role_slug,
        role_name: user.role_name,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}

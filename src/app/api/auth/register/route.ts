import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbOne, dbQuery } from "@/lib/db";
import {
  hashPassword,
  logActivity,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";

const registerSchema = z.object({
  full_name: z.string().min(2).max(100),
  email: z.string().email().max(150),
  password: z.string().min(8).max(128),
  preferred_language: z.enum(["en", "hi"]).optional(),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const limit = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide full name, valid email, and password (min 8 characters)." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await dbOne<{ id: string }>(
      `SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`,
      [email]
    );
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const readerRole = await dbOne<{ id: string }>(
      `SELECT id FROM roles WHERE slug = 'reader' LIMIT 1`
    );
    if (!readerRole) {
      return NextResponse.json({ error: "Reader role unavailable." }, { status: 500 });
    }

    const pwHash = hashPassword(parsed.data.password);
    const inserted = await dbOne<{ id: string; full_name: string; email: string }>(
      `INSERT INTO users (email, password_hash, full_name, role_id, preferred_language)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, email`,
      [
        email,
        pwHash,
        parsed.data.full_name.trim(),
        readerRole.id,
        parsed.data.preferred_language || "en",
      ]
    );

    const token = await signSessionToken({
      sub: inserted!.id,
      email: inserted!.email,
      role: "reader",
    });
    await setSessionCookie(token);

    await dbQuery(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [inserted!.id]);
    await logActivity({
      userId: inserted!.id,
      action: "auth.register",
      entityType: "user",
      entityId: inserted!.id,
      ipAddress: ip,
    });

    return NextResponse.json({ user: inserted }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}

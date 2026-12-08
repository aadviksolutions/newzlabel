import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbOne, dbQuery } from "@/lib/db";
import { hashPassword, logActivity } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/security";

const forgotSchema = z.object({ email: z.string().email() });
const resetSchema = z.object({
  token: z.string().min(20),
  password: z.string().min(8).max(128),
});

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`pwreset:${ip}`, 8, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  try {
    const body = await request.json();

    if ("token" in body) {
      const parsed = resetSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Valid token and new password (min 8 chars) required." },
          { status: 400 }
        );
      }
      const tokenHash = crypto
        .createHash("sha256")
        .update(parsed.data.token)
        .digest("hex");

      const record = await dbOne<{ id: string; user_id: string }>(
        `SELECT id, user_id FROM password_reset_tokens
         WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
         LIMIT 1`,
        [tokenHash]
      );
      if (!record) {
        return NextResponse.json(
          { error: "Invalid or expired password reset link." },
          { status: 400 }
        );
      }

      await dbQuery(`UPDATE users SET password_hash = $1 WHERE id = $2`, [
        hashPassword(parsed.data.password),
        record.user_id,
      ]);
      await dbQuery(`UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1`, [
        record.id,
      ]);
      await logActivity({
        userId: record.user_id,
        action: "auth.password_reset_completed",
        entityType: "user",
        entityId: record.user_id,
        ipAddress: ip,
      });
      return NextResponse.json({
        success: true,
        message: "Password updated successfully. You may now sign in.",
      });
    }

    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email required." }, { status: 400 });
    }

    const user = await dbOne<{ id: string }>(
      `SELECT id FROM users WHERE LOWER(email) = $1 AND is_active = TRUE LIMIT 1`,
      [parsed.data.email.trim().toLowerCase()]
    );

    if (user) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
      await dbQuery(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
        [user.id, tokenHash]
      );
      await logActivity({
        userId: user.id,
        action: "auth.password_reset_requested",
        entityType: "user",
        entityId: user.id,
        ipAddress: ip,
      });
      // Do not expose token over unconfigured email in production; log safely on server
      if (process.env.NODE_ENV !== "production") {
        console.info(`[NEWZ LABEL Dev Password Reset Token for ${parsed.data.email}]: ${rawToken}`);
      }
    }

    return NextResponse.json({
      success: true,
      message:
        "If an active account exists for that email, password reset instructions have been issued.",
    });
  } catch (err) {
    console.error("Password reset error:", err);
    return NextResponse.json({ error: "Request failed." }, { status: 500 });
  }
}

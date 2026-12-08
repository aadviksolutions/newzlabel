import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbQuery } from "@/lib/db";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";

const schema = z.object({
  email: z.string().email().max(150),
  full_name: z.string().max(100).optional(),
  preferred_language: z.enum(["en", "hi", "both"]).optional(),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  if (!checkRateLimit(`newsletter:${ip}`, 10, 60_000).allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    await dbQuery(
      `INSERT INTO newsletter_subscribers (email, full_name, preferred_language, status)
       VALUES ($1, $2, $3, 'active')
       ON CONFLICT (email) DO UPDATE
       SET status = 'active',
           full_name = COALESCE(EXCLUDED.full_name, newsletter_subscribers.full_name),
           preferred_language = EXCLUDED.preferred_language,
           unsubscribed_at = NULL`,
      [email, parsed.data.full_name?.trim() || null, parsed.data.preferred_language || "en"]
    );

    await dbQuery(
      `INSERT INTO analytics_events (event_type, entity_type, language) VALUES ('newsletter_signup', 'subscriber', $1)`,
      [parsed.data.preferred_language === "hi" ? "hi" : "en"]
    ).catch(() => {});

    return NextResponse.json({
      success: true,
      message: "Subscribed to NEWZ LABEL Daily Dispatch.",
    });
  } catch (err) {
    console.error("Newsletter error:", err);
    return NextResponse.json({ error: "Subscription failed." }, { status: 500 });
  }
}

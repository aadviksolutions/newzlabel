import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbQuery } from "@/lib/db";
import { checkRateLimit, getClientIp, sanitizePlainText, verifySameOrigin } from "@/lib/security";

const schema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(150),
  subject: z.string().min(3).max(200),
  message: z.string().min(10).max(3000),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  if (!checkRateLimit(`contact:${ip}`, 8, 60_000).allowed) {
    return NextResponse.json({ error: "Too many messages sent. Please wait." }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please fill in your name, valid email, subject, and message (min 10 characters)." },
        { status: 400 }
      );
    }

    await dbQuery(
      `INSERT INTO contact_messages (name, email, subject, message)
       VALUES ($1, $2, $3, $4)`,
      [
        sanitizePlainText(parsed.data.name),
        parsed.data.email.trim().toLowerCase(),
        sanitizePlainText(parsed.data.subject),
        sanitizePlainText(parsed.data.message),
      ]
    );

    return NextResponse.json({
      success: true,
      message: "Your message has been delivered to the NEWZ LABEL newsroom desk.",
    });
  } catch (err) {
    console.error("Contact form error:", err);
    return NextResponse.json({ error: "Unable to send message." }, { status: 500 });
  }
}

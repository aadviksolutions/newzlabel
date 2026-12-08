import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import { checkRateLimit, getClientIp, sanitizePlainText, verifySameOrigin } from "@/lib/security";

const postSchema = z.object({
  articleId: z.string().uuid(),
  authorName: z.string().min(2).max(100),
  authorEmail: z.string().email().optional().or(z.literal("")),
  language: z.enum(["en", "hi"]).optional(),
  content: z.string().min(5).max(1500),
});

export async function GET(request: NextRequest) {
  const articleId = request.nextUrl.searchParams.get("articleId");
  if (!articleId) {
    return NextResponse.json({ comments: [] });
  }
  const res = await dbQuery(
    `SELECT id, author_name, content, language, created_at::text
     FROM comments
     WHERE article_id = $1 AND status = 'approved'
     ORDER BY created_at DESC
     LIMIT 50`,
    [articleId]
  );
  return NextResponse.json({ comments: res.rows });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  if (!checkRateLimit(`comment:${ip}`, 8, 60_000).allowed) {
    return NextResponse.json({ error: "Too many comments. Please wait." }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide your name and a comment (5-1500 characters)." },
        { status: 400 }
      );
    }

    const user = await getCurrentUser();
    await dbQuery(
      `INSERT INTO comments (article_id, user_id, author_name, author_email, language, content, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending')`,
      [
        parsed.data.articleId,
        user?.id ?? null,
        sanitizePlainText(parsed.data.authorName),
        parsed.data.authorEmail || user?.email || null,
        parsed.data.language || "en",
        sanitizePlainText(parsed.data.content),
      ]
    );

    return NextResponse.json({
      success: true,
      message: "Your comment has been submitted for editorial moderation.",
    });
  } catch (err) {
    console.error("Comment submission error:", err);
    return NextResponse.json({ error: "Could not submit comment." }, { status: 500 });
  }
}

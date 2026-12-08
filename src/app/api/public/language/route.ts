import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbQuery } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const lang = body.lang === "hi" ? "hi" : "en";

    const user = await getCurrentUser();
    if (user) {
      await dbQuery(`UPDATE users SET preferred_language = $1 WHERE id = $2`, [
        lang,
        user.id,
      ]);
    }

    const res = NextResponse.json({ lang });
    res.cookies.set("nl_lang", lang, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Failed to save language preference." }, { status: 500 });
  }
}

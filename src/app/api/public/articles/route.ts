import { NextRequest, NextResponse } from "next/server";
import { getPublishedArticles, Lang } from "@/lib/queries";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const lang: Lang = sp.get("lang") === "hi" ? "hi" : "en";
    const category = sp.get("category") || undefined;
    const subcategory = sp.get("subcategory") || undefined;
    const city = sp.get("city") || undefined;
    const limit = Math.min(Math.max(Number(sp.get("limit") || 12), 1), 50);
    const offset = Math.max(Number(sp.get("offset") || 0), 0);

    const articles = await getPublishedArticles({
      lang,
      categorySlug: category,
      subcategorySlug: subcategory,
      citySlug: city,
      limit,
      offset,
      strictLanguageOnly: true,
    });

    return NextResponse.json({ articles, hasMore: articles.length === limit });
  } catch (err) {
    console.error("Public articles fetch error:", err);
    return NextResponse.json({ error: "Failed to load articles." }, { status: 500 });
  }
}

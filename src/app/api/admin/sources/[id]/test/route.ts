import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbOne } from "@/lib/db";
import { fetchAndParseFeed } from "@/lib/rss-ingestion";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "sources.manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const source = await dbOne<{ id: string; name: string; feed_url: string }>(
    `SELECT id, name, feed_url FROM news_sources WHERE id = $1`,
    [id]
  );
  if (!source) {
    return NextResponse.json({ error: "Source not found." }, { status: 404 });
  }

  try {
    const items = await fetchAndParseFeed(source.feed_url, source.name);
    return NextResponse.json({
      success: true,
      itemsCount: items.length,
      sample: items.slice(0, 5),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { success: false, error: message },
      { status: 422 }
    );
  }
}

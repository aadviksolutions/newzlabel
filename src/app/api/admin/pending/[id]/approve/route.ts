import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { hasPermission, logActivity } from "@/lib/auth";
import { convertPendingToArticle } from "@/lib/pending-approval";
import { getClientIp } from "@/lib/security";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "pending.review");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json();
  const targetStatus = (body.targetStatus || "approved") as
    | "under_editing"
    | "translation_pending"
    | "approved"
    | "scheduled"
    | "published";

  if (
    (targetStatus === "published" || targetStatus === "scheduled") &&
    !hasPermission(auth.user, "news.publish")
  ) {
    return NextResponse.json(
      { error: "Missing news.publish permission to publish or schedule directly." },
      { status: 403 }
    );
  }

  const res = await convertPendingToArticle({
    pendingId: id,
    userId: auth.user.id,
    targetStatus,
    category_id: body.category_id,
    subcategory_id: body.subcategory_id,
    english_headline: body.english_headline,
    english_summary: body.english_summary,
    english_content_html: body.english_content_html,
    hindi_headline: body.hindi_headline,
    hindi_summary: body.hindi_summary,
    hindi_content_html: body.hindi_content_html,
    image_url: body.image_url,
    image_credit: body.image_credit,
    seo_title_en: body.seo_title_en,
    seo_title_hi: body.seo_title_hi,
    seo_description_en: body.seo_description_en,
    seo_description_hi: body.seo_description_hi,
    editorial_notes: body.editorial_notes,
    tags_csv: body.tags_csv,
    scheduled_at: body.scheduled_at,
    is_breaking: body.is_breaking,
    is_featured: body.is_featured,
    is_lead: body.is_lead,
    is_trending: body.is_trending,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  await logActivity({
    userId: auth.user.id,
    action: "pending.approve",
    entityType: "pending_news",
    entityId: id,
    details: { convertedArticleId: res.articleId, targetStatus },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({
    articleId: res.articleId,
    targetStatus,
    alreadyConverted: res.alreadyConverted,
  });
}

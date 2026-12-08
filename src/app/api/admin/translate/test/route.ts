import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import { getGoogleTranslateStatus, translateTextWithGoogle } from "@/lib/google-translate";
import { getClientIp } from "@/lib/security";

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "settings.manage");
  if (!auth.ok) return auth.response;

  const status = getGoogleTranslateStatus();
  const sampleEn = "NEWZ LABEL national digital newsroom expands Hindi coverage across 28 states in 2026.";
  const sampleHi = "न्यूज़ लेबल राष्ट्रीय डिजिटल न्यूज़ डेस्क ने 2026 में हिन्दी कवरेज का विस्तार किया।";

  if (!status.configured) {
    const message =
      "Google Cloud Translation API credentials not found in server environment (.env.local). Set GOOGLE_TRANSLATE_API_KEY or GOOGLE_APPLICATION_CREDENTIALS.";
    await dbQuery(
      `INSERT INTO site_settings (key, value_json, group_name, updated_by)
       VALUES ('google_translate', $1::jsonb, 'automation', $2)
       ON CONFLICT (key) DO UPDATE SET
         value_json = site_settings.value_json || $1::jsonb,
         updated_by = $2`,
      [
        JSON.stringify({
          last_tested_at: new Date().toISOString(),
          last_test_status: "unconfigured",
          last_test_message: message,
        }),
        auth.user.id,
      ]
    );
    return NextResponse.json({ ok: false, status: "unconfigured", envStatus: status, message }, { status: 503 });
  }

  const [hiRes, enRes] = await Promise.all([
    translateTextWithGoogle(sampleEn, {
      sourceLanguage: "en",
      targetLanguage: "hi",
      format: "text",
      preserveEntities: true,
      maxRetries: 2,
    }),
    translateTextWithGoogle(sampleHi, {
      sourceLanguage: "hi",
      targetLanguage: "en",
      format: "text",
      preserveEntities: true,
      maxRetries: 2,
    }),
  ]);

  const ok = hiRes.status === "success" && enRes.status === "success";
  const testMsg = ok
    ? "Live EN↔HI Google Cloud Translation API verification succeeded."
    : hiRes.message || enRes.message || "Google Cloud Translation API test failed.";

  await dbQuery(
    `INSERT INTO site_settings (key, value_json, group_name, updated_by)
     VALUES ('google_translate', $1::jsonb, 'automation', $2)
     ON CONFLICT (key) DO UPDATE SET
       value_json = site_settings.value_json || $1::jsonb,
       updated_by = $2`,
    [
      JSON.stringify({
        last_tested_at: new Date().toISOString(),
        last_test_status: ok ? "connected" : "failed",
        last_test_message: testMsg,
      }),
      auth.user.id,
    ]
  );

  await logActivity({
    userId: auth.user.id,
    action: "google_translate.test",
    entityType: "site_settings",
    entityId: "google_translate",
    details: { ok, authMode: status.authMode },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json(
    {
      ok,
      status: ok ? "connected" : "error",
      envStatus: status,
      message: testMsg,
      samples: {
        enToHi: hiRes.text || null,
        hiToEn: enRes.text || null,
      },
    },
    { status: ok ? 200 : 502 }
  );
}

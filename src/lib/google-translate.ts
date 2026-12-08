import { v2 } from "@google-cloud/translate";
import { dbOne } from "./db";
import { sanitizeEditorialHtml } from "./security";
import { stripHtml } from "./slugify";

export interface GoogleTranslateStatus {
  configured: boolean;
  authMode: "api_key" | "service_account" | "none";
  apiKeyConfigured: boolean;
  serviceAccountConfigured: boolean;
  projectIdConfigured: boolean;
}

export interface GoogleTranslateSettingsConfig {
  enabled: boolean;
  auto_translate_rss: boolean;
  auto_detect_language: boolean;
  preserve_entities: boolean;
  max_retries: number;
  api_mode?: string;
  last_tested_at?: string | null;
  last_test_status?: string | null;
  last_test_message?: string | null;
}

function getServiceAccountCredentials():
  | { client_email: string; private_key: string; project_id?: string }
  | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      client_email?: string;
      private_key?: string;
      project_id?: string;
    };
    if (parsed.client_email && parsed.private_key) {
      return {
        client_email: parsed.client_email,
        private_key: parsed.private_key.replace(/\\n/g, "\n"),
        project_id: parsed.project_id,
      };
    }
  } catch {
    // Ignore malformed service account JSON
  }
  return null;
}

export function getGoogleTranslateStatus(): GoogleTranslateStatus {
  const apiKeyConfigured = Boolean(process.env.GOOGLE_TRANSLATE_API_KEY?.trim());
  const credentialsPath = Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim());
  const serviceJson = Boolean(getServiceAccountCredentials());
  const serviceAccountConfigured = credentialsPath || serviceJson;
  const projectIdConfigured = Boolean(process.env.GOOGLE_CLOUD_PROJECT_ID?.trim() || serviceJson);

  return {
    configured: apiKeyConfigured || serviceAccountConfigured,
    authMode: serviceAccountConfigured
      ? "service_account"
      : apiKeyConfigured
      ? "api_key"
      : "none",
    apiKeyConfigured,
    serviceAccountConfigured,
    projectIdConfigured,
  };
}

export async function getGoogleTranslateSettings(): Promise<GoogleTranslateSettingsConfig> {
  const row = await dbOne<{ value_json: Record<string, unknown> }>(
    `SELECT value_json FROM site_settings WHERE key = 'google_translate' LIMIT 1`
  ).catch(() => null);
  const v = row?.value_json || {};
  return {
    enabled: v.enabled !== false,
    auto_translate_rss: v.auto_translate_rss !== false,
    auto_detect_language: v.auto_detect_language !== false,
    preserve_entities: v.preserve_entities !== false,
    max_retries: Math.min(Math.max(Number(v.max_retries || 3), 1), 5),
    api_mode: typeof v.api_mode === "string" ? v.api_mode : "auto",
    last_tested_at: typeof v.last_tested_at === "string" ? v.last_tested_at : null,
    last_test_status: typeof v.last_test_status === "string" ? v.last_test_status : "untested",
    last_test_message: typeof v.last_test_message === "string" ? v.last_test_message : null,
  };
}

function buildTranslateClient(maxRetries = 3): v2.Translate | null {
  const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY?.trim();
  const saCreds = getServiceAccountCredentials();
  const keyFilename = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  const projectId =
    process.env.GOOGLE_CLOUD_PROJECT_ID?.trim() || saCreds?.project_id || undefined;

  if (saCreds) {
    return new v2.Translate({
      projectId,
      credentials: saCreds,
      autoRetry: true,
      maxRetries,
    });
  }
  if (keyFilename) {
    return new v2.Translate({
      projectId,
      keyFilename,
      autoRetry: true,
      maxRetries,
    });
  }
  if (apiKey) {
    return new v2.Translate({
      key: apiKey,
      projectId,
      autoRetry: true,
      maxRetries,
    });
  }
  return null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&nbsp;/g, " ");
}

/**
 * Wraps numeric figures, percentages, currency values, ISO dates, and ticker/agency acronyms
 * in Google Cloud Translate's native `translate="no"` spans so facts are preserved verbatim.
 */
function wrapPreservedTokensForHtml(plainText: string): string {
  const escaped = plainText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped.replace(
    /(?:(?:₹|\$|€|£)\s?\d+(?:[.,]\d+)?(?:\s?(?:crore|lakh|million|billion|trillion))?|\b\d{4}-\d{2}-\d{2}\b|\b\d+(?:[.,]\d+)?%|\b[A-Z]{2,6}\b(?:\s*\d+)?)/g,
    (m) => `<span translate="no">${m}</span>`
  );
}

function stripNotranslateSpans(html: string): string {
  return html.replace(/<span translate="no">([\s\S]*?)<\/span>/gi, "$1");
}

function splitParagraphsForHtmlPreserve(html: string): string {
  // Preserve numeric tokens / currencies / acronyms inside text nodes without corrupting HTML tags
  return html.replace(/>([^<]+)</g, (_, textNode: string) => {
    const protectedText = textNode.replace(
      /(?:(?:₹|\$|€|£)\s?\d+(?:[.,]\d+)?|\b\d{4}-\d{2}-\d{2}\b|\b\d+(?:[.,]\d+)?%)/g,
      (m) => `<span translate="no">${m}</span>`
    );
    return `>${protectedText}<`;
  });
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function detectLanguageWithGoogle(
  text: string
): Promise<{ language: string; confidence: number; viaGoogle: boolean }> {
  const cleaned = stripHtml(text).slice(0, 600).trim();
  const hasDevanagari = /[\u0900-\u097F]/.test(cleaned);

  const client = buildTranslateClient(2);
  if (!client || !cleaned) {
    return {
      language: hasDevanagari ? "hi" : "en",
      confidence: cleaned ? 0.85 : 0.5,
      viaGoogle: false,
    };
  }

  try {
    const [detections] = await client.detect(cleaned);
    const first = Array.isArray(detections) ? detections[0] : detections;
    if (first?.language) {
      return {
        language: first.language.toLowerCase().split("-")[0],
        confidence: Number(first.confidence || 0.9),
        viaGoogle: true,
      };
    }
  } catch {
    // Fall back deterministically to Unicode script check if detect quota fails
  }

  return {
    language: hasDevanagari ? "hi" : "en",
    confidence: 0.85,
    viaGoogle: false,
  };
}

export async function translateTextWithGoogle(
  input: string,
  options: {
    sourceLanguage?: string;
    targetLanguage: "en" | "hi";
    format?: "text" | "html";
    preserveEntities?: boolean;
    maxRetries?: number;
  }
): Promise<{
  status: "success" | "unconfigured" | "error";
  text?: string;
  retryCount: number;
  message?: string;
}> {
  const trimmed = (input || "").trim();
  if (!trimmed) {
    return { status: "success", text: "", retryCount: 0 };
  }

  const maxRetries = Math.min(Math.max(options.maxRetries ?? 3, 1), 5);
  const client = buildTranslateClient(1);
  if (!client) {
    return {
      status: "unconfigured",
      retryCount: 0,
      message:
        "Google Cloud Translation API credentials are not configured on the server. Set GOOGLE_TRANSLATE_API_KEY or GOOGLE_APPLICATION_CREDENTIALS in .env.local.",
    };
  }

  const format = options.format || "text";
  const preserveEntities = options.preserveEntities !== false;

  let payload = trimmed;
  let effectiveFormat: "text" | "html" = format;
  let wrappedPlainText = false;

  if (preserveEntities && format === "text") {
    payload = wrapPreservedTokensForHtml(trimmed);
    effectiveFormat = "html";
    wrappedPlainText = true;
  } else if (preserveEntities && format === "html") {
    payload = splitParagraphsForHtmlPreserve(trimmed);
    effectiveFormat = "html";
  }

  let lastErr = "";
  let attempts = 0;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    attempts = attempt;
    try {
      const translateOpts: v2.TranslateRequest = {
        to: options.targetLanguage,
        format: effectiveFormat,
      };
      if (options.sourceLanguage && options.sourceLanguage !== "auto") {
        translateOpts.from = options.sourceLanguage;
      }

      const [translated] = await client.translate(payload, translateOpts);
      const outRaw = Array.isArray(translated) ? translated[0] : translated;
      let cleanedOut = stripNotranslateSpans(String(outRaw || ""));
      if (wrappedPlainText || format === "text") {
        cleanedOut = decodeHtmlEntities(cleanedOut).replace(/\s+/g, " ").trim();
      } else {
        cleanedOut = sanitizeEditorialHtml(cleanedOut);
      }

      if (!cleanedOut) {
        throw new Error("Empty translation string returned by Google Cloud Translation API");
      }

      return {
        status: "success",
        text: cleanedOut,
        retryCount: attempt - 1,
      };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      if (attempt < maxRetries) {
        await sleep(600 * attempt);
      }
    }
  }

  return {
    status: "error",
    retryCount: attempts,
    message: `Google Cloud Translation failed after ${attempts} attempts: ${lastErr}`,
  };
}

export async function translateArticleWithGoogle(params: {
  sourceLanguage?: string;
  targetLanguage: "en" | "hi";
  headline: string;
  subheadline?: string;
  summary?: string;
  contentHtml: string;
}): Promise<{
  status: "success" | "unconfigured" | "error";
  provider: "google_translate";
  retryCount: number;
  data?: {
    headline: string;
    subheadline: string;
    summary: string;
    content_html: string;
    seo_title: string;
    seo_description: string;
  };
  message?: string;
}> {
  const settings = await getGoogleTranslateSettings();
  if (!settings.enabled) {
    return {
      status: "unconfigured",
      provider: "google_translate",
      retryCount: 0,
      message: "Google Cloud Translation is disabled in Admin Settings.",
    };
  }

  const src =
    params.sourceLanguage && params.sourceLanguage !== "auto"
      ? params.sourceLanguage
      : undefined;

  const hRes = await translateTextWithGoogle(params.headline, {
    sourceLanguage: src,
    targetLanguage: params.targetLanguage,
    format: "text",
    preserveEntities: settings.preserve_entities,
    maxRetries: settings.max_retries,
  });
  if (hRes.status !== "success" || !hRes.text) {
    return {
      status: hRes.status,
      provider: "google_translate",
      retryCount: hRes.retryCount,
      message: hRes.message,
    };
  }

  let totalRetries = hRes.retryCount;

  const subRes = params.subheadline?.trim()
    ? await translateTextWithGoogle(params.subheadline, {
        sourceLanguage: src,
        targetLanguage: params.targetLanguage,
        format: "text",
        preserveEntities: settings.preserve_entities,
        maxRetries: settings.max_retries,
      })
    : { status: "success" as const, text: "", retryCount: 0 };
  totalRetries += subRes.retryCount;

  const sumRes = params.summary?.trim()
    ? await translateTextWithGoogle(params.summary, {
        sourceLanguage: src,
        targetLanguage: params.targetLanguage,
        format: "text",
        preserveEntities: settings.preserve_entities,
        maxRetries: settings.max_retries,
      })
    : { status: "success" as const, text: hRes.text, retryCount: 0 };
  if (sumRes.status !== "success") {
    return {
      status: sumRes.status,
      provider: "google_translate",
      retryCount: totalRetries + sumRes.retryCount,
      message: sumRes.message,
    };
  }
  totalRetries += sumRes.retryCount;

  const htmlInput = params.contentHtml?.trim() || `<p>${params.summary || params.headline}</p>`;
  const bodyRes = await translateTextWithGoogle(htmlInput, {
    sourceLanguage: src,
    targetLanguage: params.targetLanguage,
    format: "html",
    preserveEntities: settings.preserve_entities,
    maxRetries: settings.max_retries,
  });
  if (bodyRes.status !== "success" || !bodyRes.text) {
    return {
      status: bodyRes.status,
      provider: "google_translate",
      retryCount: totalRetries + bodyRes.retryCount,
      message: bodyRes.message,
    };
  }
  totalRetries += bodyRes.retryCount;

  const translatedSummary = (sumRes.text || stripHtml(bodyRes.text)).trim();

  return {
    status: "success",
    provider: "google_translate",
    retryCount: totalRetries,
    data: {
      headline: hRes.text.trim(),
      subheadline: (subRes.text || "").trim(),
      summary: translatedSummary,
      content_html: bodyRes.text,
      seo_title: hRes.text.trim().slice(0, 65),
      seo_description: translatedSummary.slice(0, 155),
    },
  };
}

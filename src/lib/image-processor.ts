import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { isSafePublicHttpUrl } from "./security";
import { getSupabaseAdminClient } from "./supabase";

export type ImageSourceType =
  | "rss_media_content"
  | "rss_media_thumbnail"
  | "rss_enclosure"
  | "rss_html_img"
  | "og_image"
  | "twitter_image"
  | "structured_data"
  | "authorized_provider"
  | "admin_upload"
  | "admin_url";

export type ImageProcessingStatus =
  | "ready"
  | "processing"
  | "missing"
  | "failed"
  | "needs_review";

export type ImageLicenseStatus =
  | "editorial_owned"
  | "licensed_republish"
  | "authorized_remote"
  | "pending_verification"
  | "missing";

export interface CandidateImage {
  url: string;
  source: ImageSourceType;
  credit?: string;
}

export interface ProcessedImageResult {
  ok: boolean;
  featuredImageUrl: string | null;
  thumbnailUrl: string | null;
  storagePath: string | null;
  imageSource: ImageSourceType | null;
  imageCredit: string | null;
  licenseStatus: ImageLicenseStatus;
  processingStatus: ImageProcessingStatus;
  width: number | null;
  height: number | null;
  error: string | null;
  resolvedArticleUrl?: string | null;
}

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const BLOCKED_IMAGE_PATTERNS = [
  /lh3\.googleusercontent\.com\/J6_coFbog/i,
  /news\.google\.com\/_?\//i,
  /news\.google\.com\/api/i,
  /gstatic\.com\/images\/branding/i,
  /favicon/i,
  /doubleclick\.net/i,
  /scorecardresearch/i,
  /analytics/i,
  /\/pixel\b/i,
  /1x1/i,
  /spacer\./i,
  /\.svg(?:\?|$)/i,
  /\.ico(?:\?|$)/i,
];

export function isValidCandidateImageUrl(rawUrl: string): boolean {
  if (!rawUrl || !isSafePublicHttpUrl(rawUrl)) return false;
  return !BLOCKED_IMAGE_PATTERNS.some((rx) => rx.test(rawUrl));
}

function resolveUrlMaybeRelative(rawUrl: string, baseUrl: string): string | null {
  try {
    const abs = new URL(rawUrl.trim(), baseUrl).toString();
    return isValidCandidateImageUrl(abs) ? abs : null;
  } catch {
    return null;
  }
}

/**
 * Decodes Google News wrapper links (https://news.google.com/rss/articles/...) to
 * the underlying publisher article URL via Google's Fbv4je batchexecute endpoint.
 */
export async function resolvePublisherArticleUrl(articleUrl: string): Promise<string> {
  if (!articleUrl || !isSafePublicHttpUrl(articleUrl)) return articleUrl;
  try {
    const parsed = new URL(articleUrl);
    if (!parsed.hostname.includes("news.google.com")) {
      return articleUrl;
    }

    const res = await fetch(articleUrl, {
      redirect: "follow",
      headers: { "User-Agent": BROWSER_UA, Accept: "text/html,application/xhtml+xml" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return articleUrl;
    if (res.url && !res.url.includes("news.google.com") && isSafePublicHttpUrl(res.url)) {
      return res.url;
    }

    const html = await res.text();
    const dataP = html.match(/data-p="([^"]+)"/)?.[1];
    if (!dataP) return articleUrl;

    const decodedAttr = dataP.replace(/&quot;/g, '"').replace(/&amp;/g, "&");
    const parsedAttr = JSON.parse(decodedAttr.replace("%.@.", '["garturlreq",')) as unknown[];
    const payload = JSON.stringify([
      [["Fbv4je", JSON.stringify([...parsedAttr.slice(0, -6), ...parsedAttr.slice(-2)]), "null", "generic"]],
    ]);

    const batchRes = await fetch("https://news.google.com/_/DotsSplashUi/data/batchexecute", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "User-Agent": BROWSER_UA,
      },
      body: `f.req=${encodeURIComponent(payload)}`,
      signal: AbortSignal.timeout(10_000),
    });
    if (!batchRes.ok) return articleUrl;
    const batchText = await batchRes.text();
    const resLine = batchText.split("\n").find((l) => l.includes("garturlres"));
    if (!resLine) return articleUrl;
    const outer = JSON.parse(resLine) as [[string, string, string]];
    const inner = JSON.parse(outer[0][2]) as [string, string];
    const resolved = inner?.[1];
    if (resolved && isSafePublicHttpUrl(resolved)) {
      return resolved;
    }
  } catch {
    // Fall back to original URL cleanly if Google News decoding fails
  }
  return articleUrl;
}

function extractMetaContents(html: string, keys: string[], baseUrl: string): string[] {
  const out: string[] = [];
  const metaRegex = /<meta\b([^>]+)>/gi;
  let m: RegExpExecArray | null;
  while ((m = metaRegex.exec(html)) !== null) {
    const attrs = m[1];
    const propMatch = attrs.match(/(?:property|name|itemprop)=["']([^"']+)["']/i);
    if (!propMatch) continue;
    const key = propMatch[1].toLowerCase().trim();
    if (!keys.includes(key)) continue;
    const contentMatch = attrs.match(/content=["']([^"']+)["']/i);
    if (!contentMatch) continue;
    const decoded = contentMatch[1].replace(/&amp;/g, "&");
    const abs = resolveUrlMaybeRelative(decoded, baseUrl);
    if (abs && !out.includes(abs)) out.push(abs);
  }
  return out;
}

function walkJsonLdForImages(node: unknown, baseUrl: string, out: string[]) {
  if (!node) return;
  if (typeof node === "string") {
    const abs = resolveUrlMaybeRelative(node, baseUrl);
    if (abs && !out.includes(abs)) out.push(abs);
    return;
  }
  if (Array.isArray(node)) {
    for (const el of node) walkJsonLdForImages(el, baseUrl, out);
    return;
  }
  if (typeof node === "object") {
    const rec = node as Record<string, unknown>;
    if (rec.image !== undefined) walkJsonLdForImages(rec.image, baseUrl, out);
    if (rec.thumbnailUrl !== undefined) walkJsonLdForImages(rec.thumbnailUrl, baseUrl, out);
    if (rec.url && typeof rec.url === "string" && rec["@type"] === "ImageObject") {
      walkJsonLdForImages(rec.url, baseUrl, out);
    }
    if (rec["@graph"]) walkJsonLdForImages(rec["@graph"], baseUrl, out);
  }
}

function extractStructuredDataImages(html: string, baseUrl: string): string[] {
  const out: string[] = [];
  const scriptRegex =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = scriptRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1].trim());
      walkJsonLdForImages(parsed, baseUrl, out);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return out;
}

/**
 * Fetches article HTML metadata (Open Graph -> Twitter/X card -> JSON-LD)
 * strictly following permitted public HTTP rules.
 */
export async function extractMetadataImagesFromArticleUrl(
  articleUrl: string
): Promise<{ resolvedUrl: string; candidates: CandidateImage[] }> {
  const resolvedUrl = await resolvePublisherArticleUrl(articleUrl);
  const candidates: CandidateImage[] = [];

  if (!isSafePublicHttpUrl(resolvedUrl) || resolvedUrl.includes("news.google.com")) {
    return { resolvedUrl, candidates };
  }

  try {
    const res = await fetch(resolvedUrl, {
      redirect: "follow",
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { resolvedUrl, candidates };

    const ctype = (res.headers.get("content-type") || "").toLowerCase();
    if (!ctype.includes("text/html") && !ctype.includes("xhtml")) {
      return { resolvedUrl, candidates };
    }

    // Read up to ~350KB of head/body to locate OG, Twitter & JSON-LD cleanly
    const html = (await res.text()).slice(0, 350_000);
    const finalBase = res.url && isSafePublicHttpUrl(res.url) ? res.url : resolvedUrl;

    // Priority 4: Open Graph
    for (const u of extractMetaContents(
      html,
      ["og:image:secure_url", "og:image", "og:image:url"],
      finalBase
    )) {
      candidates.push({ url: u, source: "og_image" });
    }

    // Priority 5: Twitter/X Card
    for (const u of extractMetaContents(
      html,
      ["twitter:image", "twitter:image:src"],
      finalBase
    )) {
      if (!candidates.some((c) => c.url === u)) {
        candidates.push({ url: u, source: "twitter_image" });
      }
    }

    // Priority 6: Structured Data (JSON-LD)
    for (const u of extractStructuredDataImages(html, finalBase)) {
      if (!candidates.some((c) => c.url === u)) {
        candidates.push({ url: u, source: "structured_data" });
      }
    }

    return { resolvedUrl: finalBase, candidates };
  } catch {
    return { resolvedUrl, candidates };
  }
}

/**
 * Priority 7: Authorized Licensed Image Provider API (Pexels / Unsplash)
 * Only called when API credentials are explicitly configured in server env.
 * Returns empty if unconfigured; never returns random unattributed or AI images.
 */
export async function searchAuthorizedImageProvider(
  headline: string
): Promise<CandidateImage | null> {
  const pexelsKey = process.env.PEXELS_API_KEY?.trim();
  const unsplashKey = process.env.UNSPLASH_ACCESS_KEY?.trim();
  if (!pexelsKey && !unsplashKey) return null;

  const keywords = headline
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 4)
    .join(" ");
  if (!keywords) return null;

  if (pexelsKey) {
    try {
      const res = await fetch(
        `https://api.pexels.com/v1/search?query=${encodeURIComponent(keywords)}&per_page=1&orientation=landscape`,
        {
          headers: { Authorization: pexelsKey },
          signal: AbortSignal.timeout(8_000),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          photos?: Array<{ src?: { large2x?: string; landscape?: string }; photographer?: string }>;
        };
        const p = data.photos?.[0];
        const url = p?.src?.large2x || p?.src?.landscape;
        if (url && isSafePublicHttpUrl(url)) {
          return {
            url,
            source: "authorized_provider",
            credit: p?.photographer ? `Photo by ${p.photographer} via Pexels` : "Licensed Pexels Photo",
          };
        }
      }
    } catch {
      // Ignore provider failure and fall through
    }
  }

  if (unsplashKey) {
    try {
      const res = await fetch(
        `https://api.unsplash.com/search/photos?query=${encodeURIComponent(keywords)}&per_page=1&orientation=landscape`,
        {
          headers: { Authorization: `Client-ID ${unsplashKey}` },
          signal: AbortSignal.timeout(8_000),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ urls?: { regular?: string }; user?: { name?: string } }>;
        };
        const p = data.results?.[0];
        const url = p?.urls?.regular;
        if (url && isSafePublicHttpUrl(url)) {
          return {
            url,
            source: "authorized_provider",
            credit: p?.user?.name ? `Photo by ${p.user.name} on Unsplash` : "Unsplash Editorial",
          };
        }
      }
    } catch {
      // Ignore
    }
  }

  return null;
}

async function fetchAndVerifyImageBinary(
  imageUrl: string,
  refererUrl?: string
): Promise<
  | { ok: true; buffer: Buffer; width: number; height: number; mimeType: string }
  | { ok: false; error: string }
> {
  if (!isValidCandidateImageUrl(imageUrl)) {
    return { ok: false, error: "Blocked unsafe or placeholder image URL" };
  }

  let lastErr = "Image fetch failed";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(imageUrl, {
        redirect: "follow",
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8,*/*;q=0.5",
          ...(refererUrl && isSafePublicHttpUrl(refererUrl) ? { Referer: refererUrl } : {}),
        },
        signal: AbortSignal.timeout(10_000),
      });

      if (!res.ok) {
        lastErr = `HTTP ${res.status} fetching image`;
        if (res.status >= 500 || res.status === 429) {
          await new Promise((r) => setTimeout(r, 450 * attempt));
          continue;
        }
        return { ok: false, error: lastErr };
      }

      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      if (
        contentType &&
        !contentType.startsWith("image/") &&
        !contentType.includes("octet-stream")
      ) {
        return { ok: false, error: `Unsupported content type: ${contentType}` };
      }
      if (contentType.includes("svg") || contentType.includes("icon")) {
        return { ok: false, error: `Rejected icon/vector image type: ${contentType}` };
      }

      const arr = await res.arrayBuffer();
      if (arr.byteLength < 2048 || arr.byteLength > 12 * 1024 * 1024) {
        return { ok: false, error: `Invalid image byte size: ${arr.byteLength}` };
      }

      const buffer = Buffer.from(arr);
      const meta = await sharp(buffer).metadata();
      const width = meta.width || 0;
      const height = meta.height || 0;

      if (!meta.format || !["jpeg", "png", "webp", "gif", "avif", "tiff"].includes(meta.format)) {
        return { ok: false, error: `Unsupported decoded format: ${meta.format || "unknown"}` };
      }
      if (width < 240 || height < 130) {
        return { ok: false, error: `Image dimensions too small (${width}x${height})` };
      }

      return {
        ok: true,
        buffer,
        width,
        height,
        mimeType: contentType || `image/${meta.format}`,
      };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      if (attempt < 2) await new Promise((r) => setTimeout(r, 400));
    }
  }

  return { ok: false, error: lastErr };
}

export async function storeProcessedNewsImageVariants(buffer: Buffer): Promise<{
  featuredUrl: string;
  thumbnailUrl: string;
  storagePath: string;
  width: number;
  height: number;
}> {
  const monthDir = new Date().toISOString().slice(0, 7);
  const id = `${Date.now()}-${crypto.randomBytes(5).toString("hex")}`;

  const featuredBuf = await sharp(buffer)
    .rotate()
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer();
  const featuredMeta = await sharp(featuredBuf).metadata();

  const thumbBuf = await sharp(buffer)
    .rotate()
    .resize({ width: 480, height: 270, fit: "cover", position: "attention" })
    .webp({ quality: 80 })
    .toBuffer();

  const supabase = getSupabaseAdminClient();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "newzlabel-media";

  const featuredObj = `news/${monthDir}/${id}-featured.webp`;
  const thumbObj = `news/${monthDir}/${id}-thumb.webp`;

  if (supabase) {
    const [up1, up2] = await Promise.all([
      supabase.storage.from(bucket).upload(featuredObj, featuredBuf, { contentType: "image/webp" }),
      supabase.storage.from(bucket).upload(thumbObj, thumbBuf, { contentType: "image/webp" }),
    ]);
    if (!up1.error && !up2.error) {
      const fUrl = supabase.storage.from(bucket).getPublicUrl(featuredObj).data.publicUrl;
      const tUrl = supabase.storage.from(bucket).getPublicUrl(thumbObj).data.publicUrl;
      return {
        featuredUrl: fUrl,
        thumbnailUrl: tUrl,
        storagePath: featuredObj,
        width: featuredMeta.width || 1200,
        height: featuredMeta.height || 675,
      };
    }
  }

  const localDir = path.resolve(process.cwd(), "public", "uploads", "news", monthDir);
  await fs.mkdir(localDir, { recursive: true });
  await Promise.all([
    fs.writeFile(path.join(localDir, `${id}-featured.webp`), featuredBuf),
    fs.writeFile(path.join(localDir, `${id}-thumb.webp`), thumbBuf),
  ]);

  return {
    featuredUrl: `/uploads/news/${monthDir}/${id}-featured.webp`,
    thumbnailUrl: `/uploads/news/${monthDir}/${id}-thumb.webp`,
    storagePath: `/uploads/news/${monthDir}/${id}-featured.webp`,
    width: featuredMeta.width || 1200,
    height: featuredMeta.height || 675,
  };
}

/**
 * Full extraction -> verification -> license-aware storage pipeline.
 */
export async function resolveAndVerifyArticleImage(params: {
  rssCandidates: CandidateImage[];
  articleUrl: string;
  headline: string;
  sourceName: string;
  licensePermission: "summary_with_link" | "full_republish_permitted" | "metadata_only";
  attributionText?: string | null;
}): Promise<ProcessedImageResult> {
  const candidates: CandidateImage[] = [];
  for (const c of params.rssCandidates) {
    // Upgrade known low-res BBC RSS thumbnails to clean unwatermarked 976px HD photos
    if (c.url.includes("ichef.bbci.co.uk/ace/standard/240/")) {
      candidates.push({
        url: c.url.replace("/ace/standard/240/", "/ace/standard/976/"),
        source: c.source,
        credit: c.credit,
      });
    }
    candidates.push(c);
  }
  let resolvedArticleUrl = params.articleUrl;
  let fetchedPageMeta = false;

  // Priority 4, 5, 6: Decode publisher article URL & inspect OG / Twitter / JSON-LD metadata
  if (candidates.length === 0) {
    const meta = await extractMetadataImagesFromArticleUrl(params.articleUrl);
    resolvedArticleUrl = meta.resolvedUrl;
    fetchedPageMeta = true;
    candidates.push(...meta.candidates);
  }

  // Priority 7: Authorized licensed provider API (if configured in env)
  if (candidates.length === 0) {
    const licensed = await searchAuthorizedImageProvider(params.headline);
    if (licensed) candidates.push(licensed);
  }

  if (candidates.length === 0) {
    return {
      ok: false,
      featuredImageUrl: null,
      thumbnailUrl: null,
      storagePath: null,
      imageSource: null,
      imageCredit: null,
      licenseStatus: "missing",
      processingStatus: "missing",
      width: null,
      height: null,
      error: "No valid RSS, Open Graph, Twitter Card, structured data, or licensed image found.",
      resolvedArticleUrl,
    };
  }

  const errors: string[] = [];
  let fallbackLowRes:
    | { cand: CandidateImage; buffer: Buffer; width: number; height: number }
    | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    const check = await fetchAndVerifyImageBinary(cand.url, resolvedArticleUrl);
    if (!check.ok) {
      errors.push(`${cand.source}: ${check.error}`);
      continue;
    }

    // If only a low-res RSS thumbnail (< 500px) was found so far, try fetching unbranded HD OG/JSON-LD image
    if (check.width < 500 && !fetchedPageMeta) {
      fetchedPageMeta = true;
      fallbackLowRes = { cand, buffer: check.buffer, width: check.width, height: check.height };
      const meta = await extractMetadataImagesFromArticleUrl(params.articleUrl);
      resolvedArticleUrl = meta.resolvedUrl;
      const hdClean = meta.candidates.filter(
        (m) => !/\/branded_(news|hindi|sport|mundo)\//i.test(m.url)
      );
      if (hdClean.length > 0) {
        candidates.push(...hdClean);
        continue;
      }
    }

    const finalChoice =
      check.width < 500 && fallbackLowRes && fallbackLowRes.width >= check.width
        ? fallbackLowRes
        : { cand, buffer: check.buffer, width: check.width, height: check.height };

    const credit = finalChoice.cand.credit || params.attributionText || params.sourceName;

    // Store downloaded optimized variants locally/Supabase ONLY where licensing permits
    if (
      params.licensePermission === "full_republish_permitted" ||
      finalChoice.cand.source === "authorized_provider"
    ) {
      try {
        const stored = await storeProcessedNewsImageVariants(finalChoice.buffer);
        return {
          ok: true,
          featuredImageUrl: stored.featuredUrl,
          thumbnailUrl: stored.thumbnailUrl,
          storagePath: stored.storagePath,
          imageSource: finalChoice.cand.source,
          imageCredit: credit,
          licenseStatus: "licensed_republish",
          processingStatus: "ready",
          width: stored.width,
          height: stored.height,
          error: null,
          resolvedArticleUrl,
        };
      } catch {
        // Fallback to verified authorized remote URL if disk write failed
      }
    }

    return {
      ok: true,
      featuredImageUrl: finalChoice.cand.url,
      thumbnailUrl: finalChoice.cand.url,
      storagePath: null,
      imageSource: finalChoice.cand.source,
      imageCredit: credit,
      licenseStatus: "authorized_remote",
      processingStatus: "ready",
      width: finalChoice.width,
      height: finalChoice.height,
      error: null,
      resolvedArticleUrl,
    };
  }

  if (fallbackLowRes) {
    return {
      ok: true,
      featuredImageUrl: fallbackLowRes.cand.url,
      thumbnailUrl: fallbackLowRes.cand.url,
      storagePath: null,
      imageSource: fallbackLowRes.cand.source,
      imageCredit: fallbackLowRes.cand.credit || params.attributionText || params.sourceName,
      licenseStatus: "authorized_remote",
      processingStatus: "ready",
      width: fallbackLowRes.width,
      height: fallbackLowRes.height,
      error: null,
      resolvedArticleUrl,
    };
  }

  return {
    ok: false,
    featuredImageUrl: null,
    thumbnailUrl: null,
    storagePath: null,
    imageSource: null,
    imageCredit: null,
    licenseStatus: "missing",
    processingStatus: "failed",
    width: null,
    height: null,
    error: errors.slice(0, 3).join(" | "),
    resolvedArticleUrl,
  };
}

/**
 * Verifies a single existing or manually supplied image URL (local upload or remote HTTP).
 */
export async function verifySingleImageUrl(
  imageUrl: string,
  refererUrl?: string
): Promise<{
  ok: boolean;
  processingStatus: ImageProcessingStatus;
  width: number | null;
  height: number | null;
  error: string | null;
}> {
  if (!imageUrl || !imageUrl.trim()) {
    return {
      ok: false,
      processingStatus: "missing",
      width: null,
      height: null,
      error: "Image URL is empty",
    };
  }

  if (imageUrl.startsWith("/uploads/")) {
    const absPath = path.resolve(process.cwd(), "public", imageUrl.replace(/^\//, ""));
    try {
      const buf = await fs.readFile(absPath);
      const meta = await sharp(buf).metadata();
      return {
        ok: true,
        processingStatus: "ready",
        width: meta.width || null,
        height: meta.height || null,
        error: null,
      };
    } catch {
      return {
        ok: false,
        processingStatus: "failed",
        width: null,
        height: null,
        error: "Local uploaded file not found or unreadable",
      };
    }
  }

  const check = await fetchAndVerifyImageBinary(imageUrl, refererUrl);
  if (!check.ok) {
    return {
      ok: false,
      processingStatus: "failed",
      width: null,
      height: null,
      error: check.error,
    };
  }
  return {
    ok: true,
    processingStatus: "ready",
    width: check.width,
    height: check.height,
    error: null,
  };
}

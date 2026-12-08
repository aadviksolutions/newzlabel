import { XMLParser } from "fast-xml-parser";
import { revalidateNewsroomPaths } from "./cache";
import { dbOne, dbQuery, withTransaction } from "./db";
import {
  detectLanguageWithGoogle,
  getGoogleTranslateSettings,
  translateArticleWithGoogle,
} from "./google-translate";
import {
  CandidateImage,
  isValidCandidateImageUrl,
  resolveAndVerifyArticleImage,
} from "./image-processor";
import { isSafePublicHttpUrl, sanitizeEditorialHtml, sanitizePlainText } from "./security";
import {
  canonicalizeUrl,
  computeTitleSimilarity,
  createSlug,
  estimateReadingTimeMinutes,
  extractYouTubeEmbedId,
  normalizeTitle,
  sha256,
  stripHtml,
} from "./slugify";

export interface NewsSourceRow {
  id: string;
  name: string;
  source_type: string;
  feed_url: string;
  language: "en" | "hi" | "bilingual";
  default_category_id: string | null;
  priority: number;
  fetch_frequency_minutes: number;
  is_active: boolean;
  is_trusted: boolean;
  publish_mode: "auto_publish" | "manual_approval";
  license_permission: "summary_with_link" | "full_republish_permitted" | "metadata_only";
  allow_breaking: boolean;
  requires_attribution: boolean;
  attribution_text: string | null;
  consecutive_failures?: number;
}

export interface ParsedFeedItem {
  externalId: string;
  title: string;
  description: string;
  link: string;
  pubDate: string | null;
  sourceName: string;
  imageUrl: string | null;
  imageCandidates: CandidateImage[];
  galleryImages: string[];
  videoUrl: string | null;
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
});

const CHHATTISGARH_CITIES: Array<{ token: string; city: string; slug: string }> = [
  { token: "raipur", city: "Raipur", slug: "raipur" },
  { token: "रायपुर", city: "Raipur", slug: "raipur" },
  { token: "bilaspur", city: "Bilaspur", slug: "bilaspur" },
  { token: "बिलासपुर", city: "Bilaspur", slug: "bilaspur" },
  { token: "durg", city: "Durg", slug: "durg" },
  { token: "दुर्ग", city: "Durg", slug: "durg" },
  { token: "bhilai", city: "Bhilai", slug: "bhilai" },
  { token: "भिलाई", city: "Bhilai", slug: "bhilai" },
  { token: "korba", city: "Korba", slug: "korba" },
  { token: "कोरबा", city: "Korba", slug: "korba" },
  { token: "raigarh", city: "Raigarh", slug: "raigarh" },
  { token: "रायगढ़", city: "Raigarh", slug: "raigarh" },
  { token: "jagdalpur", city: "Jagdalpur", slug: "jagdalpur" },
  { token: "जगदलपुर", city: "Jagdalpur", slug: "jagdalpur" },
  { token: "ambikapur", city: "Ambikapur", slug: "ambikapur" },
  { token: "अंबिकापुर", city: "Ambikapur", slug: "ambikapur" },
  { token: "rajnandgaon", city: "Rajnandgaon", slug: "rajnandgaon" },
  { token: "राजनांदगांव", city: "Rajnandgaon", slug: "rajnandgaon" },
];

const TOPIC_KEYWORDS: Array<{ slug: string; pattern: RegExp }> = [
  { slug: "politics", pattern: /\b(election|bjp|congress|parliament|lok sabha|rajya sabha|minister|cabinet|cm|pm modi|vote|राजनीति|चुनाव|संसद|मंत्रिमंडल)\b/i },
  { slug: "business", pattern: /\b(market|sensex|nifty|rbi|bank|gdp|tata|reliance|adani|revenue|profit|ipo|बिज़नेस|बाज़ार|बैंक|शेयर)\b/i },
  { slug: "technology", pattern: /\b(ai|artificial intelligence|openai|google|apple|microsoft|smartphone|cyber|tech|software|टेक्नोलॉजी|एआई)\b/i },
  { slug: "startups", pattern: /\b(startup|funding|unicorn|venture capital|seed round|स्टार्टअप)\b/i },
  { slug: "sports", pattern: /\b(cricket|ipl|bcci|kohli|rohit|football|fifa|hockey|olympics|match|tournament|क्रिकेट|खेल)\b/i },
  { slug: "entertainment", pattern: /\b(bollywood|hollywood|film|movie|cinema|actor|ott|netflix|box office|बॉलीवुड|फिल्म|मनोरंजन)\b/i },
  { slug: "education", pattern: /\b(exam|cbse|neet|jee|upsc|university|school|admission|result|शिक्षा|परीक्षा|परिणाम)\b/i },
  { slug: "health", pattern: /\b(health|hospital|doctor|who|vaccine|disease|medical|स्वास्थ्य|अस्पताल)\b/i },
  { slug: "science", pattern: /\b(isro|nasa|space|rocket|satellite|climate|research|विज्ञान|इसरो|अंतरिक्ष)\b/i },
  { slug: "crime", pattern: /\b(police|arrest|fir|court|supreme court|murder|scam|fraud|अपराध|पुलिस|गिरफ्तार)\b/i },
  { slug: "world", pattern: /\b(ukraine|russia|usa|china|gaza|israel|un|europe|middle east|विदेश|अंतरराष्ट्रीय)\b/i },
];

const BREAKING_URGENCY_REGEX = /\b(breaking|just in|urgent|alert|flash|live updates|ब्रेकिंग|बड़ी खबर|अलर्ट)\b/i;

export function stripTrailingPublisherSuffix(title: string, sourceName?: string): string {
  let clean = (title || "").trim();
  if (!clean) return clean;
  // Strip aggregator "- Publisher Name" or "| Publisher Name" trailing attribution from public headlines
  const sepMatch = clean.match(/^(.*?)\s+(?:-|—|–|\|)\s+([^-|—–]{2,65})$/);
  if (sepMatch) {
    const base = sepMatch[1].trim();
    const tail = sepMatch[2].trim();
    if (base.length >= 18) {
      // Remove if it matches sourceName or looks like an outlet attribution suffix
      const isOutlet =
        (sourceName && tail.toLowerCase().includes(sourceName.toLowerCase())) ||
        !/\d/.test(tail);
      if (isOutlet) {
        clean = base;
      }
    }
  }
  return clean;
}

function extractTextField(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val === "object" && val !== null) {
    const record = val as Record<string, unknown>;
    if (typeof record["#text"] === "string") return record["#text"];
    if (typeof record["@_href"] === "string") return record["@_href"];
  }
  return "";
}

function pushCandidate(
  list: CandidateImage[],
  candidateUrl: unknown,
  source: CandidateImage["source"]
) {
  if (typeof candidateUrl !== "string") return;
  const trimmed = candidateUrl.trim();
  if (trimmed && isValidCandidateImageUrl(trimmed) && !list.some((c) => c.url === trimmed)) {
    list.push({ url: trimmed, source });
  }
}

function extractImagesFromRaw(
  item: Record<string, unknown>,
  rawDesc: string
): { imageUrl: string | null; candidates: CandidateImage[]; galleryImages: string[] } {
  const candidates: CandidateImage[] = [];

  const inspectMedia = (obj: unknown, sourceType: CandidateImage["source"]) => {
    if (!obj) return;
    if (Array.isArray(obj)) {
      for (const el of obj) inspectMedia(el, sourceType);
      return;
    }
    if (typeof obj === "object") {
      const rec = obj as Record<string, unknown>;
      const type = String(rec["@_type"] || "").toLowerCase();
      const medium = String(rec["@_medium"] || "").toLowerCase();
      if (!type || type.startsWith("image/") || medium === "image") {
        pushCandidate(candidates, rec["@_url"], sourceType);
        pushCandidate(candidates, rec["@_href"], sourceType);
      }
      if (rec["media:content"]) inspectMedia(rec["media:content"], "rss_media_content");
      if (rec["media:thumbnail"]) inspectMedia(rec["media:thumbnail"], "rss_media_thumbnail");
    }
  };

  // Strict Priority 1 -> 2 -> 3
  inspectMedia(item["media:content"], "rss_media_content");
  inspectMedia(item["media:group"], "rss_media_content");
  inspectMedia(item["media:thumbnail"], "rss_media_thumbnail");
  inspectMedia(item["enclosure"], "rss_enclosure");
  inspectMedia(item["itunes:image"], "rss_enclosure");

  if (item["image"] && typeof item["image"] === "object") {
    const imgObj = item["image"] as Record<string, unknown>;
    pushCandidate(candidates, imgObj["url"] || imgObj["@_href"], "rss_enclosure");
  } else {
    pushCandidate(candidates, item["image"], "rss_enclosure");
  }

  const imgRegex = /<img[^>]+src=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = imgRegex.exec(rawDesc)) !== null) {
    pushCandidate(candidates, match[1], "rss_html_img");
  }

  return {
    imageUrl: candidates[0]?.url || null,
    candidates,
    galleryImages: candidates.map((c) => c.url).slice(0, 6),
  };
}

function extractVideoFromRaw(item: Record<string, unknown>, rawDesc: string): string | null {
  const enclosure = item["enclosure"];
  const inspect = (enc: unknown): string | null => {
    if (!enc || typeof enc !== "object") return null;
    const rec = enc as Record<string, unknown>;
    const type = String(rec["@_type"] || "");
    const url = rec["@_url"];
    if (typeof url === "string" && type.startsWith("video/") && isSafePublicHttpUrl(url)) {
      return url;
    }
    return null;
  };
  if (Array.isArray(enclosure)) {
    for (const e of enclosure) {
      const v = inspect(e);
      if (v) return v;
    }
  } else {
    const v = inspect(enclosure);
    if (v) return v;
  }

  const ytMatch = rawDesc.match(/https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)[\w-]{11}/i);
  if (ytMatch && extractYouTubeEmbedId(ytMatch[0])) {
    return ytMatch[0];
  }
  return null;
}

export async function fetchAndParseFeed(
  feedUrl: string,
  defaultSourceName: string
): Promise<ParsedFeedItem[]> {
  if (!isSafePublicHttpUrl(feedUrl)) {
    throw new Error("Blocked unsafe or non-public feed URL.");
  }

  const userAgent =
    process.env.INGESTION_USER_AGENT ||
    "NewzLabelBot/1.0 (+https://newzlabel.com/en/info/editorial-policy)";

  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15_000);
      const res = await fetch(feedUrl, {
        headers: {
          "User-Agent": userAgent,
          Accept:
            "application/rss+xml, application/atom+xml, application/xml, application/json, text/xml;q=0.9",
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching feed`);
      }

      const contentType = res.headers.get("content-type") || "";
      const bodyText = await res.text();

      if (contentType.includes("application/json") || bodyText.trim().startsWith("{")) {
        const json = JSON.parse(bodyText) as {
          items?: Array<Record<string, unknown>>;
          articles?: Array<Record<string, unknown>>;
        };
        const list = json.items || json.articles || [];
        return list
          .slice(0, 25)
          .map((entry, idx) => {
            const cands: CandidateImage[] = [];
            pushCandidate(cands, entry.urlToImage, "rss_enclosure");
            pushCandidate(cands, entry.image, "rss_enclosure");
            return {
              externalId: String(entry.id || entry.url || entry.link || idx),
              title: sanitizePlainText(String(entry.title || "")),
              description: sanitizePlainText(String(entry.description || entry.summary || "")).slice(0, 600),
              link: String(entry.url || entry.link || ""),
              pubDate: entry.publishedAt
                ? String(entry.publishedAt)
                : entry.pubDate
                  ? String(entry.pubDate)
                  : null,
              sourceName:
                typeof entry.source === "object" && entry.source !== null
                  ? String((entry.source as Record<string, unknown>).name || defaultSourceName)
                  : defaultSourceName,
              imageUrl: cands[0]?.url || null,
              imageCandidates: cands,
              galleryImages: cands.map((c) => c.url),
              videoUrl:
                typeof entry.videoUrl === "string" && isSafePublicHttpUrl(entry.videoUrl)
                  ? entry.videoUrl
                  : null,
            };
          })
          .filter((i) => i.title && i.link);
      }

      const parsed = xmlParser.parse(bodyText) as Record<string, unknown>;
      // RSS 2.0
      const rssChannel = (parsed.rss as Record<string, unknown> | undefined)?.channel as
        | Record<string, unknown>
        | undefined;
      if (rssChannel) {
        const rawItems = Array.isArray(rssChannel.item)
          ? rssChannel.item
          : rssChannel.item
            ? [rssChannel.item]
            : [];
        return (rawItems as Array<Record<string, unknown>>)
          .slice(0, 25)
          .map((item, idx) => {
            const rawDesc = extractTextField(item.description || item["content:encoded"]);
            const link = extractTextField(item.link);
            const rawTitle = extractTextField(item.title);
            const sourceTag = extractTextField(item.source);
            const guid = extractTextField(item.guid) || link || String(idx);
            const { imageUrl, candidates, galleryImages } = extractImagesFromRaw(item, rawDesc);
            return {
              externalId: guid,
              title: sanitizePlainText(rawTitle),
              description: sanitizePlainText(rawDesc).slice(0, 600),
              link,
              pubDate: extractTextField(item.pubDate) || null,
              sourceName: sourceTag || defaultSourceName,
              imageUrl,
              imageCandidates: candidates,
              galleryImages,
              videoUrl: extractVideoFromRaw(item, rawDesc),
            };
          })
          .filter((i) => i.title && i.link);
      }

      // Atom 1.0
      const atomFeed = parsed.feed as Record<string, unknown> | undefined;
      if (atomFeed) {
        const rawEntries = Array.isArray(atomFeed.entry)
          ? atomFeed.entry
          : atomFeed.entry
            ? [atomFeed.entry]
            : [];
        return (rawEntries as Array<Record<string, unknown>>)
          .slice(0, 25)
          .map((entry, idx) => {
            const rawDesc = extractTextField(entry.summary || entry.content);
            let link = "";
            if (Array.isArray(entry.link)) {
              const alt = entry.link.find(
                (l) => typeof l === "object" && l !== null && (l as Record<string, unknown>)["@_rel"] !== "self"
              );
              link = extractTextField(alt || entry.link[0]);
            } else {
              link = extractTextField(entry.link);
            }
            const { imageUrl, candidates, galleryImages } = extractImagesFromRaw(entry, rawDesc);
            return {
              externalId: extractTextField(entry.id) || link || String(idx),
              title: sanitizePlainText(extractTextField(entry.title)),
              description: sanitizePlainText(rawDesc).slice(0, 600),
              link,
              pubDate: extractTextField(entry.published || entry.updated) || null,
              sourceName: defaultSourceName,
              imageUrl,
              imageCandidates: candidates,
              galleryImages,
              videoUrl: extractVideoFromRaw(entry, rawDesc),
            };
          })
          .filter((i) => i.title && i.link);
      }

      throw new Error("Unsupported feed format (expected RSS 2.0, Atom 1.0, or JSON feed)");
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
  }

  throw lastError || new Error("Feed fetch failed");
}

function detectGeoTags(text: string): { geo: Record<string, string>; citySlug?: string } {
  const lower = text.toLowerCase();
  const geo: Record<string, string> = {};
  for (const entry of CHHATTISGARH_CITIES) {
    if (lower.includes(entry.token)) {
      geo.state = "Chhattisgarh";
      geo.city = entry.city;
      return { geo, citySlug: entry.slug };
    }
  }
  if (lower.includes("chhattisgarh") || lower.includes("छत्तीसगढ़")) {
    geo.state = "Chhattisgarh";
  }
  return { geo };
}

function detectTopicSlug(text: string): string | null {
  for (const rule of TOPIC_KEYWORDS) {
    if (rule.pattern.test(text)) return rule.slug;
  }
  return null;
}

export async function runIngestionForSource(
  source: NewsSourceRow,
  options: {
    triggerType?: "cron" | "manual" | "retry";
    maxItems?: number;
    useGoogleTranslate?: boolean;
    defaultPublishMode?: "auto_publish" | "manual_approval";
    allowRssBreaking?: boolean;
    similarityThreshold?: number;
  } = {}
): Promise<{
  jobId: string;
  status: "completed" | "partial" | "failed";
  discovered: number;
  queued: number;
  autoPublished: number;
  duplicates: number;
  updatedExisting: number;
  missingImagesHeld: number;
  errorMessage?: string;
}> {
  const startedAt = Date.now();
  const triggerType = options.triggerType || "cron";
  const maxItems = options.maxItems ?? 15;
  const similarityThreshold = options.similarityThreshold ?? 0.72;
  const gtSettings = await getGoogleTranslateSettings();
  const runGoogleTranslate =
    (options.useGoogleTranslate ?? true) && gtSettings.enabled && gtSettings.auto_translate_rss;

  const jobRow = await dbOne<{ id: string }>(
    `INSERT INTO ingestion_jobs (source_id, trigger_type, status)
     VALUES ($1, $2, 'running') RETURNING id`,
    [source.id, triggerType]
  );
  const jobId = jobRow!.id;

  let discovered = 0;
  let queued = 0;
  let autoPublished = 0;
  let duplicates = 0;
  let updatedExisting = 0;
  let missingImagesHeld = 0;

  try {
    const items = await fetchAndParseFeed(source.feed_url, source.name);
    const sliced = items.slice(0, maxItems);
    discovered = sliced.length;

    const [recentPending, recentArticles, categoriesRes, subcategoriesRes, existingArticlesRes] =
      await Promise.all([
        dbQuery<{
          id: string;
          normalized_title: string;
          url_hash: string;
          converted_article_id: string | null;
        }>(
          `SELECT id, normalized_title, url_hash, converted_article_id FROM pending_news ORDER BY created_at DESC LIMIT 250`
        ),
        dbQuery<{ article_id: string; headline: string }>(
          `SELECT article_id, headline FROM article_translations ORDER BY created_at DESC LIMIT 250`
        ),
        dbQuery<{ id: string; slug: string }>(`SELECT id, slug FROM categories WHERE is_active = TRUE`),
        dbQuery<{ id: string; slug: string; category_id: string }>(
          `SELECT id, slug, category_id FROM subcategories WHERE is_active = TRUE`
        ),
        dbQuery<{
          id: string;
          source_url: string;
          manual_edited: boolean;
          edited_fields: string[] | null;
        }>(
          `SELECT id, source_url, manual_edited, edited_fields FROM news_articles WHERE is_rss_imported = TRUE AND source_url IS NOT NULL LIMIT 300`
        ),
      ]);

    const catBySlug = new Map(categoriesRes.rows.map((c) => [c.slug, c.id]));
    const subBySlug = new Map(subcategoriesRes.rows.map((s) => [s.slug, s]));
    const articleByUrl = new Map(
      existingArticlesRes.rows.map((a) => [canonicalizeUrl(a.source_url), a])
    );

    const effectiveMode = source.publish_mode || options.defaultPublishMode || "manual_approval";
    const canAttemptAutoPublish = Boolean(source.is_trusted) && effectiveMode === "auto_publish";

    for (const item of sliced) {
      const canonical = canonicalizeUrl(item.link);
      const urlHash = sha256(canonical);
      const cleanHeadline = stripTrailingPublisherSuffix(item.title, item.sourceName);
      const cleanDesc = item.description
        ? stripTrailingPublisherSuffix(item.description, item.sourceName)
        : "";
      const normTitle = normalizeTitle(cleanHeadline);

      // Step 2: Detect original language cleanly
      const langDetect = gtSettings.auto_detect_language
        ? await detectLanguageWithGoogle(`${cleanHeadline} ${cleanDesc}`)
        : { language: source.language === "hi" ? "hi" : "en" };
      const detectedLang = langDetect.language;
      const dbOrigLang: "en" | "hi" =
        source.language === "hi"
          ? "hi"
          : source.language === "en"
            ? "en"
            : detectedLang === "hi"
              ? "hi"
              : "en";

      // Exact URL duplicate check & safe non-destructive sync (never overwriting manual edits)
      const existingPending = await dbOne<{
        id: string;
        converted_article_id: string | null;
      }>(`SELECT id, converted_article_id FROM pending_news WHERE url_hash = $1 LIMIT 1`, [urlHash]);

      if (existingPending) {
        const linkedId = existingPending.converted_article_id || articleByUrl.get(canonical)?.id;
        if (linkedId) {
          const articleMeta = await dbOne<{
            id: string;
            featured_image_url: string | null;
            image_processing_status: string | null;
            manual_edited: boolean;
            edited_fields: string[] | null;
          }>(
            `SELECT id, featured_image_url, image_processing_status, manual_edited, edited_fields FROM news_articles WHERE id = $1`,
            [linkedId]
          );

          if (articleMeta && !articleMeta.manual_edited) {
            const editedFields = new Set(articleMeta.edited_fields || []);
            if (
              (!articleMeta.featured_image_url || articleMeta.image_processing_status !== "ready") &&
              !editedFields.has("featured_image_url")
            ) {
              const recovered = await resolveAndVerifyArticleImage({
                rssCandidates: item.imageCandidates,
                articleUrl: item.link,
                headline: cleanHeadline,
                sourceName: item.sourceName,
                licensePermission: source.license_permission,
                attributionText: source.attribution_text,
              });
              if (recovered.ok && recovered.featuredImageUrl) {
                await dbQuery(
                  `UPDATE news_articles
                   SET featured_image_url = $2,
                       featured_image_thumbnail_url = $3,
                       featured_image_storage_path = $4,
                       image_source = $5,
                       featured_image_credit = COALESCE(featured_image_credit, $6),
                       image_license_status = $7,
                       image_processing_status = 'ready',
                       image_width = $8,
                       image_height = $9,
                       image_error = NULL,
                       last_rss_synced_at = NOW()
                   WHERE id = $1`,
                  [
                    linkedId,
                    recovered.featuredImageUrl,
                    recovered.thumbnailUrl,
                    recovered.storagePath,
                    recovered.imageSource,
                    recovered.imageCredit,
                    recovered.licenseStatus,
                    recovered.width,
                    recovered.height,
                  ]
                );
              }
            } else {
              await dbQuery(`UPDATE news_articles SET last_rss_synced_at = NOW() WHERE id = $1`, [linkedId]);
            }
            updatedExisting++;
          }
        }
        duplicates++;
        continue;
      }

      // Near-duplicate headline similarity check
      let duplicatePendingId: string | null = null;
      let duplicateArticleId: string | null = null;
      let bestScore = 0;
      let duplicateReason: string | null = null;

      for (const p of recentPending.rows) {
        const score = computeTitleSimilarity(normTitle, p.normalized_title);
        if (score >= similarityThreshold && score > bestScore) {
          bestScore = score;
          duplicatePendingId = p.id;
          duplicateArticleId = null;
          duplicateReason = `Near-duplicate headline (${Math.round(score * 100)}% match) in approval queue`;
        }
      }

      for (const a of recentArticles.rows) {
        const score = computeTitleSimilarity(normTitle, a.headline);
        if (score >= similarityThreshold && score > bestScore) {
          bestScore = score;
          duplicateArticleId = a.article_id;
          duplicatePendingId = null;
          duplicateReason = `Near-duplicate headline (${Math.round(score * 100)}% match) of existing article`;
        }
      }

      const fullSearchText = `${cleanHeadline} ${cleanDesc}`;
      const { geo: geoTags, citySlug } = detectGeoTags(fullSearchText);
      const topicSlug = detectTopicSlug(fullSearchText);

      let suggestedCategoryId = source.default_category_id || null;
      let suggestedSubcategoryId: string | null = null;

      if (geoTags.state === "Chhattisgarh" && catBySlug.has("chhattisgarh")) {
        suggestedCategoryId = catBySlug.get("chhattisgarh") || suggestedCategoryId;
        if (citySlug && subBySlug.has(citySlug)) {
          suggestedSubcategoryId = subBySlug.get(citySlug)!.id;
        }
      } else if (topicSlug && catBySlug.has(topicSlug)) {
        suggestedCategoryId = catBySlug.get(topicSlug) || suggestedCategoryId;
      }

      const itemPriority: "high" | "medium" | "normal" =
        BREAKING_URGENCY_REGEX.test(cleanHeadline) || source.priority >= 90
          ? "high"
          : source.priority >= 75
            ? "medium"
            : "normal";

      const newsType =
        options.allowRssBreaking && source.allow_breaking && BREAKING_URGENCY_REGEX.test(cleanHeadline)
          ? "breaking"
          : item.videoUrl
            ? "video"
            : "standard";

      // Step 4: Comprehensive Image Extraction & Verification
      const imgResult = await resolveAndVerifyArticleImage({
        rssCandidates: item.imageCandidates,
        articleUrl: item.link,
        headline: cleanHeadline,
        sourceName: item.sourceName,
        licensePermission: source.license_permission,
        attributionText: source.attribution_text,
      });

      const resolvedSourceUrl =
        imgResult.resolvedArticleUrl && isSafePublicHttpUrl(imgResult.resolvedArticleUrl)
          ? canonicalizeUrl(imgResult.resolvedArticleUrl)
          : canonical;

      // Step 3 & 4 & 5: Official Google Cloud Translation API (EN <-> HI)
      const baseSummary = cleanDesc || cleanHeadline;
      const baseHtml = sanitizeEditorialHtml(`<p>${baseSummary}</p>`);

      let englishHeadline: string | null = detectedLang === "en" ? cleanHeadline : null;
      let englishSummary: string | null = detectedLang === "en" ? baseSummary : null;
      let englishHtml: string | null = detectedLang === "en" ? baseHtml : null;

      let hindiHeadline: string | null = detectedLang === "hi" ? cleanHeadline : null;
      let hindiSummary: string | null = detectedLang === "hi" ? baseSummary : null;
      let hindiHtml: string | null = detectedLang === "hi" ? baseHtml : null;

      let translationStatus: "completed" | "pending" | "partial" | "failed" = "pending";
      let translationError: string | null = null;
      let translationRetryCount = 0;

      if (runGoogleTranslate) {
        if (!englishHeadline) {
          const enTr = await translateArticleWithGoogle({
            sourceLanguage: detectedLang,
            targetLanguage: "en",
            headline: cleanHeadline,
            summary: baseSummary,
            contentHtml: baseHtml,
          });
          translationRetryCount += enTr.retryCount;
          if (enTr.status === "success" && enTr.data) {
            englishHeadline = enTr.data.headline;
            englishSummary = enTr.data.summary;
            englishHtml = enTr.data.content_html;
          } else {
            translationError = enTr.message || "Google Translate EN failed";
            translationStatus = enTr.status === "unconfigured" ? "pending" : "failed";
          }
        }

        if (!hindiHeadline) {
          const hiTr = await translateArticleWithGoogle({
            sourceLanguage: detectedLang,
            targetLanguage: "hi",
            headline: cleanHeadline,
            summary: baseSummary,
            contentHtml: baseHtml,
          });
          translationRetryCount += hiTr.retryCount;
          if (hiTr.status === "success" && hiTr.data) {
            hindiHeadline = hiTr.data.headline;
            hindiSummary = hiTr.data.summary;
            hindiHtml = hiTr.data.content_html;
          } else {
            translationError = hiTr.message || translationError || "Google Translate HI failed";
            translationStatus = hiTr.status === "unconfigured" ? "pending" : "failed";
          }
        }

        if (englishHeadline && hindiHeadline) {
          translationStatus = "completed";
          translationError = null;
        } else if (englishHeadline || hindiHeadline) {
          if (translationStatus !== "failed") translationStatus = "partial";
        }
      } else {
        translationStatus = englishHeadline && hindiHeadline ? "completed" : "partial";
      }

      let pubDateIso: string | null = null;
      if (item.pubDate) {
        const parsedDate = new Date(item.pubDate);
        if (!Number.isNaN(parsedDate.getTime())) {
          pubDateIso = parsedDate.toISOString();
        }
      }

      // Auto-Publish Validation Rules (Mandatory Featured Image Enforced Strictly)
      const validationErrors: string[] = [];
      if (!cleanHeadline || cleanHeadline.trim().length < 8) {
        validationErrors.push("Headline is too short or invalid");
      }
      if (!isSafePublicHttpUrl(item.link)) {
        validationErrors.push("Invalid or unsafe article URL");
      }
      if (!pubDateIso) {
        validationErrors.push("Missing or invalid publication date");
      }
      if (!suggestedCategoryId) {
        validationErrors.push("No category assigned");
      }
      if (duplicatePendingId || duplicateArticleId || bestScore >= similarityThreshold) {
        validationErrors.push(duplicateReason || "Suspected duplicate article");
      }
      if (source.license_permission === "metadata_only") {
        validationErrors.push("Source license permits metadata discovery only");
      }
      if (!imgResult.ok || !imgResult.featuredImageUrl) {
        missingImagesHeld++;
        validationErrors.push(
          `Mandatory image missing/failed (${imgResult.error || "no valid image found"})`
        );
      }
      if (!source.is_trusted) {
        validationErrors.push("Source is not marked as Trusted for auto-publishing");
      }

      const shouldAutoPublish =
        canAttemptAutoPublish &&
        imgResult.ok &&
        Boolean(imgResult.featuredImageUrl) &&
        validationErrors.length === 0;

      if (shouldAutoPublish) {
        await withTransaction(async (client) => {
          const isBreakingItem =
            Boolean(options.allowRssBreaking) &&
            Boolean(source.allow_breaking) &&
            BREAKING_URGENCY_REGEX.test(cleanHeadline);

          const hasEnglish = Boolean(englishHeadline && englishHeadline.trim().length >= 6);
          const hasHindi = Boolean(hindiHeadline && hindiHeadline.trim().length >= 6);
          const isTranslationPending = !(hasEnglish && hasHindi);

          const artRes = await client.query<{ id: string }>(
            `INSERT INTO news_articles (
               primary_category_id, original_language, status,
               is_breaking, breaking_priority, geo_scope, state_name, city_name,
               featured_image_url, featured_image_thumbnail_url, featured_image_storage_path,
               image_source, featured_image_credit, image_license_status, image_processing_status,
               image_width, image_height, image_error,
               embedded_video_url, source_name, source_url, source_attribution,
               is_rss_imported, source_id, manual_edited,
               translation_pending, translation_status, translation_error, translation_retry_count,
               last_rss_synced_at, reading_time_minutes, published_at
             ) VALUES (
               $1,$2,'published',$3,$4,$5,$6,$7,
               $8,$9,$10,$11,$12,$13,'ready',$14,$15,NULL,
               $16,$17,$18,$19,
               TRUE,$20,FALSE,
               $21,$22,$23,$24,
               NOW(),$25,$26
             ) RETURNING id`,
            [
              suggestedCategoryId,
              dbOrigLang,
              isBreakingItem,
              source.priority,
              geoTags.state ? "state" : "national",
              geoTags.state || null,
              geoTags.city || null,
              imgResult.featuredImageUrl,
              imgResult.thumbnailUrl,
              imgResult.storagePath,
              imgResult.imageSource,
              imgResult.imageCredit || item.sourceName,
              imgResult.licenseStatus,
              imgResult.width,
              imgResult.height,
              item.videoUrl || null,
              item.sourceName,
              resolvedSourceUrl,
              source.requires_attribution ? `Via ${item.sourceName}` : null,
              source.id,
              isTranslationPending,
              translationStatus,
              translationError,
              translationRetryCount,
              estimateReadingTimeMinutes(baseSummary),
              pubDateIso || new Date().toISOString(),
            ]
          );

          const newArticleId = artRes.rows[0].id;

          if (suggestedCategoryId) {
            await client.query(
              `INSERT INTO article_categories (article_id, category_id, subcategory_id, is_primary)
               VALUES ($1,$2,$3,TRUE) ON CONFLICT DO NOTHING`,
              [newArticleId, suggestedCategoryId, suggestedSubcategoryId]
            );
          }

          // Save available verified translations (never publish an incomplete/untranslated stub!)
          for (const targetLang of ["en", "hi"] as const) {
            const hl = targetLang === "en" ? englishHeadline : hindiHeadline;
            const sum = (targetLang === "en" ? englishSummary : hindiSummary) || hl || "";
            const html = (targetLang === "en" ? englishHtml : hindiHtml) || `<p>${sum}</p>`;
            if (hl && hl.trim().length >= 6) {
              const safeHtml = sanitizeEditorialHtml(html);
              const slug = `${createSlug(hl.trim(), targetLang)}-${newArticleId.slice(0, 6)}`;
              await client.query(
                `INSERT INTO article_translations (
                   article_id, language, slug, headline, summary, content_html, content_text,
                   translation_status, is_published, published_at, ai_assisted, seo_title, seo_description
                 ) VALUES ($1,$2,$3,$4,$5,$6,$7,'published',TRUE,$8,FALSE,$9,$10)`,
                [
                  newArticleId,
                  targetLang,
                  slug,
                  hl.trim(),
                  sum.trim(),
                  safeHtml,
                  stripHtml(safeHtml),
                  pubDateIso || new Date().toISOString(),
                  hl.trim().slice(0, 65),
                  sum.trim().slice(0, 155),
                ]
              );
            } else {
              const pendingSlug = `pending-${targetLang}-${newArticleId.slice(0, 8)}`;
              await client.query(
                `INSERT INTO article_translations (
                   article_id, language, slug, headline, summary, content_html, content_text,
                   translation_status, is_published, ai_assisted
                 ) VALUES ($1,$2,$3,$4,'','','','pending',FALSE,FALSE)
                 ON CONFLICT (article_id, language) DO NOTHING`,
                [newArticleId, targetLang, pendingSlug, cleanHeadline]
              );
            }
          }

          if (isBreakingItem) {
            await client.query(
              `INSERT INTO breaking_news_items (
                 article_id, headline_en, headline_hi, language_mode, priority,
                 display_order, is_active, is_auto_rss, starts_at, expires_at
               ) VALUES ($1,$2,$3,$4,$5,0,TRUE,TRUE,NOW(),NOW() + INTERVAL '12 hours')`,
              [
                newArticleId,
                englishHeadline,
                hindiHeadline,
                hasEnglish && hasHindi ? "both" : dbOrigLang,
                source.priority,
              ]
            );
          }

          await client.query(
            `INSERT INTO pending_news (
               source_id, ingestion_job_id, external_id, canonical_url, url_hash,
               normalized_title, original_language, original_headline, suggested_headline,
               short_description, hindi_headline, hindi_summary,
               english_headline, english_summary, source_name, source_article_url,
               published_at_source, image_url, featured_image_thumbnail_url, featured_image_storage_path,
               image_source, image_credit, image_license_status, image_processing_status,
               image_width, image_height, image_error, gallery_images, video_url,
               suggested_category_id, suggested_subcategory_id, geo_tags,
               priority, news_type, status, translation_status, translation_error, translation_retry_count,
               reviewed_at, converted_article_id, validation_errors, hindi_content, english_content
             ) VALUES (
               $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,'ready',$24,$25,NULL,$26::jsonb,$27,$28,$29,$30::jsonb,$31,$32,'published',$33,$34,$35,NOW(),$36,'[]'::jsonb,$37,$38
             ) ON CONFLICT (url_hash) DO NOTHING`,
            [
              source.id,
              jobId,
              item.externalId,
              canonical,
              urlHash,
              normTitle,
              dbOrigLang,
              item.title,
              cleanHeadline,
              cleanDesc,
              hindiHeadline,
              hindiSummary,
              englishHeadline,
              englishSummary,
              item.sourceName,
              resolvedSourceUrl,
              pubDateIso,
              imgResult.featuredImageUrl,
              imgResult.thumbnailUrl,
              imgResult.storagePath,
              imgResult.imageSource,
              imgResult.imageCredit || item.sourceName,
              imgResult.licenseStatus,
              imgResult.width,
              imgResult.height,
              JSON.stringify(item.galleryImages),
              item.videoUrl,
              suggestedCategoryId,
              suggestedSubcategoryId,
              JSON.stringify(geoTags),
              itemPriority,
              newsType,
              translationStatus,
              translationError,
              translationRetryCount,
              newArticleId,
              hindiHtml || null,
              englishHtml || null,
            ]
          );
        });
        autoPublished++;
      } else {
        await dbQuery(
          `INSERT INTO pending_news (
             source_id, ingestion_job_id, external_id, canonical_url, url_hash,
             normalized_title, original_language, original_headline, suggested_headline,
             short_description, hindi_headline, hindi_summary,
             english_headline, english_summary, source_name, source_article_url,
             published_at_source, image_url, featured_image_thumbnail_url, featured_image_storage_path,
             image_source, image_credit, image_license_status, image_processing_status,
             image_width, image_height, image_error, gallery_images, video_url,
             suggested_category_id, suggested_subcategory_id, geo_tags,
             duplicate_of_pending_id, duplicate_of_article_id, duplicate_score, duplicate_reason,
             priority, news_type, translation_status, translation_error, translation_retry_count,
             validation_errors, hindi_content, english_content, status
           ) VALUES (
             $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28::jsonb,$29,$30,$31,$32::jsonb,$33,$34,$35,$36,$37,$38,$39,$40,$41,$42::jsonb,$43,$44,'pending_review'
           ) ON CONFLICT (url_hash) DO NOTHING`,
          [
            source.id,
            jobId,
            item.externalId,
            canonical,
            urlHash,
            normTitle,
            dbOrigLang,
            item.title,
            cleanHeadline,
            cleanDesc,
            hindiHeadline,
            hindiSummary,
            englishHeadline,
            englishSummary,
            item.sourceName,
            resolvedSourceUrl,
            pubDateIso,
            imgResult.featuredImageUrl,
            imgResult.thumbnailUrl,
            imgResult.storagePath,
            imgResult.imageSource,
            imgResult.featuredImageUrl ? imgResult.imageCredit || item.sourceName : null,
            imgResult.licenseStatus,
            imgResult.processingStatus,
            imgResult.width,
            imgResult.height,
            imgResult.error,
            JSON.stringify(item.galleryImages),
            item.videoUrl,
            suggestedCategoryId,
            suggestedSubcategoryId,
            JSON.stringify(geoTags),
            duplicatePendingId,
            duplicateArticleId,
            bestScore,
            duplicateReason,
            itemPriority,
            newsType,
            translationStatus,
            translationError,
            translationRetryCount,
            JSON.stringify(validationErrors),
            hindiHtml || null,
            englishHtml || null,
          ]
        );
        queued++;
      }

      recentPending.rows.unshift({
        id: urlHash,
        normalized_title: normTitle,
        url_hash: urlHash,
        converted_article_id: null,
      });
    }

    const durationMs = Date.now() - startedAt;
    await dbQuery(
      `UPDATE news_sources
       SET last_fetched_at = NOW(),
           last_success_at = NOW(),
           last_error = NULL,
           consecutive_failures = 0,
           total_imported = total_imported + $2
       WHERE id = $1`,
      [source.id, queued + autoPublished]
    );

    await dbQuery(
      `UPDATE ingestion_jobs
       SET status = 'completed',
           items_discovered = $2,
           items_queued = $3,
           items_duplicates = $4,
           duration_ms = $5,
           finished_at = NOW()
       WHERE id = $1`,
      [jobId, discovered, queued + autoPublished, duplicates, durationMs]
    );

    if (autoPublished > 0 || updatedExisting > 0) {
      revalidateNewsroomPaths();
    }

    return {
      jobId,
      status: "completed",
      discovered,
      queued,
      autoPublished,
      duplicates,
      updatedExisting,
      missingImagesHeld,
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    const durationMs = Date.now() - startedAt;

    await dbQuery(
      `UPDATE news_sources
       SET last_fetched_at = NOW(),
           last_error = $2,
           consecutive_failures = consecutive_failures + 1
       WHERE id = $1`,
      [source.id, errorMessage.slice(0, 500)]
    );

    await dbQuery(
      `UPDATE ingestion_jobs
       SET status = 'failed',
           items_discovered = $2,
           items_queued = $3,
           items_duplicates = $4,
           error_message = $5,
           duration_ms = $6,
           finished_at = NOW()
       WHERE id = $1`,
      [jobId, discovered, queued + autoPublished, duplicates, errorMessage.slice(0, 500), durationMs]
    );

    return {
      jobId,
      status: "failed",
      discovered,
      queued,
      autoPublished,
      duplicates,
      updatedExisting,
      missingImagesHeld,
      errorMessage,
    };
  }
}

export async function runHourlyIngestionBatch(
  triggerType: "cron" | "manual" = "cron"
) {
  const settingsRows = await dbQuery<{ key: string; value_json: Record<string, unknown> }>(
    `SELECT key, value_json FROM site_settings WHERE key IN ('automation', 'breaking_ticker')`
  );
  const settingsMap = new Map(settingsRows.rows.map((r) => [r.key, r.value_json ?? {}]));
  const config = settingsMap.get("automation") ?? {};
  const tickerCfg = settingsMap.get("breaking_ticker") ?? {};
  const maxItems = Number(config.max_items_per_source || 15);
  const useGoogleTranslate = config.auto_ai_translate !== false;
  const defaultPublishMode =
    config.default_publish_mode === "manual_approval" ? "manual_approval" : "auto_publish";
  const allowRssBreaking = Boolean(
    config.allow_rss_breaking || tickerCfg.allow_auto_rss_breaking
  );
  const similarityThreshold = Number(config.duplicate_similarity_threshold || 0.72);

  const sourcesRes = await dbQuery<NewsSourceRow>(
    `SELECT id, name, source_type, feed_url, language, default_category_id,
            priority, fetch_frequency_minutes, is_active, is_trusted, publish_mode,
            license_permission, allow_breaking, requires_attribution, attribution_text,
            consecutive_failures
     FROM news_sources
     WHERE is_active = TRUE
     ORDER BY priority DESC, name ASC`
  );

  const results = [];
  for (const source of sourcesRes.rows) {
    if (triggerType === "cron" && source.fetch_frequency_minutes > 60) {
      const last = await dbOne<{ last_fetched_at: string | null }>(
        `SELECT last_fetched_at FROM news_sources WHERE id = $1`,
        [source.id]
      );
      if (last?.last_fetched_at) {
        const minsSince = (Date.now() - new Date(last.last_fetched_at).getTime()) / 60_000;
        if (minsSince < source.fetch_frequency_minutes - 2) continue;
      }
    }

    const effectiveTrigger: "cron" | "manual" | "retry" =
      triggerType === "cron" && (source.consecutive_failures || 0) > 0 && (source.consecutive_failures || 0) < 5
        ? "retry"
        : triggerType;

    const res = await runIngestionForSource(source, {
      triggerType: effectiveTrigger,
      maxItems,
      useGoogleTranslate,
      defaultPublishMode,
      allowRssBreaking,
      similarityThreshold,
    });
    results.push({ sourceId: source.id, sourceName: source.name, ...res });
  }

  return results;
}

/**
 * Re-extracts verified images for existing articles missing featured images and enforces
 * the mandatory-image publishing rule by moving unrecoverable articles into Pending Image Review.
 */
export async function backfillMissingNewsImages(limit = 50): Promise<{
  checked: number;
  recovered: number;
  heldForReview: number;
}> {
  const missingRows = await dbQuery<{
    id: string;
    status: string;
    source_name: string | null;
    source_url: string | null;
    license_permission: "summary_with_link" | "full_republish_permitted" | "metadata_only" | null;
    attribution_text: string | null;
    headline: string | null;
  }>(
    `SELECT a.id, a.status, a.source_name, a.source_url,
            ns.license_permission, ns.attribution_text,
            COALESCE(t_en.headline, t_hi.headline, 'News Article') AS headline
     FROM news_articles a
     LEFT JOIN news_sources ns ON ns.id = a.source_id
     LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en'
     LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi'
     WHERE COALESCE(a.featured_image_url, '') = ''
       AND (a.status = 'published' OR COALESCE(a.image_processing_status, 'missing') IN ('pending', 'missing', 'processing'))
     ORDER BY a.created_at DESC
     LIMIT $1`,
    [limit]
  );

  let recovered = 0;
  let heldForReview = 0;

  // Process concurrently in small batches of 4 so editorial scan completes fast
  for (let i = 0; i < missingRows.rows.length; i += 4) {
    const chunk = missingRows.rows.slice(i, i + 4);
    await Promise.all(
      chunk.map(async (row) => {
        if (row.source_url && isSafePublicHttpUrl(row.source_url)) {
          const res = await resolveAndVerifyArticleImage({
            rssCandidates: [],
            articleUrl: row.source_url,
            headline: row.headline || "News",
            sourceName: row.source_name || "Editorial Desk",
            licensePermission: row.license_permission || "summary_with_link",
            attributionText: row.attribution_text,
          });

          if (res.ok && res.featuredImageUrl) {
            await dbQuery(
              `UPDATE news_articles
               SET featured_image_url = $2,
                   featured_image_thumbnail_url = $3,
                   featured_image_storage_path = $4,
                   image_source = $5,
                   featured_image_credit = COALESCE(featured_image_credit, $6),
                   image_license_status = $7,
                   image_processing_status = 'ready',
                   image_width = $8,
                   image_height = $9,
                   image_error = NULL
               WHERE id = $1`,
              [
                row.id,
                res.featuredImageUrl,
                res.thumbnailUrl,
                res.storagePath,
                res.imageSource,
                res.imageCredit,
                res.licenseStatus,
                res.width,
                res.height,
              ]
            );
            recovered++;
            return;
          }

          await dbQuery(
            `UPDATE news_articles
             SET status = CASE WHEN status = 'published' THEN 'pending_review' ELSE status END,
                 image_processing_status = 'needs_review',
                 image_license_status = 'missing',
                 image_error = $2
             WHERE id = $1`,
            [row.id, (res.error || "No valid image found").slice(0, 400)]
          );
          if (row.status === "published") {
            await dbQuery(
              `UPDATE article_translations SET is_published = FALSE WHERE article_id = $1`,
              [row.id]
            );
          }
          heldForReview++;
        } else {
          await dbQuery(
            `UPDATE news_articles
             SET status = CASE WHEN status = 'published' THEN 'pending_review' ELSE status END,
                 image_processing_status = 'needs_review',
                 image_license_status = 'missing',
                 image_error = 'No image uploaded and no valid source URL to extract'
             WHERE id = $1`,
            [row.id]
          );
          if (row.status === "published") {
            await dbQuery(
              `UPDATE article_translations SET is_published = FALSE WHERE article_id = $1`,
              [row.id]
            );
          }
          heldForReview++;
        }
      })
    );
  }

  if (recovered > 0 || heldForReview > 0) {
    revalidateNewsroomPaths();
  }

  return {
    checked: missingRows.rows.length,
    recovered,
    heldForReview,
  };
}

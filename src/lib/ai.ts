export type AIProviderName = "gemini" | "openai" | "none";

export interface AIStatus {
  configured: boolean;
  activeProvider: AIProviderName;
  geminiConfigured: boolean;
  openaiConfigured: boolean;
  geminiModel: string;
  openaiModel: string;
}

export function getAIProviderStatus(): AIStatus {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const openaiConfigured = Boolean(process.env.OPENAI_API_KEY?.trim());
  const activeProvider: AIProviderName = geminiConfigured
    ? "gemini"
    : openaiConfigured
    ? "openai"
    : "none";

  return {
    configured: geminiConfigured || openaiConfigured,
    activeProvider,
    geminiConfigured,
    openaiConfigured,
    geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    openaiModel: process.env.OPENAI_MODEL || "gpt-4o-mini",
  };
}

async function callGeminiJSON(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Empty response from Gemini API");
  return text;
}

async function callOpenAIJSON(prompt: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  if (!apiKey) throw new Error("OPENAI_API_KEY is not configured");

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are a senior bilingual (Hindi & English) newsroom editor. Always preserve facts, names, dates, numbers, and quotes faithfully. Respond only with valid JSON.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("Empty response from OpenAI API");
  return text;
}

async function executeAIJsonPrompt<T>(prompt: string): Promise<{
  status: "success" | "unconfigured" | "error";
  provider: AIProviderName;
  data?: T;
  message?: string;
}> {
  const status = getAIProviderStatus();
  if (!status.configured) {
    return {
      status: "unconfigured",
      provider: "none",
      message:
        "No server-side AI API key configured. Set GEMINI_API_KEY or OPENAI_API_KEY in .env.local to enable AI headlines, summaries, and translations.",
    };
  }

  const providers: Array<"gemini" | "openai"> = [];
  if (status.geminiConfigured) providers.push("gemini");
  if (status.openaiConfigured) providers.push("openai");

  let lastErr = "";
  for (const provider of providers) {
    try {
      const raw =
        provider === "gemini"
          ? await callGeminiJSON(prompt)
          : await callOpenAIJSON(prompt);
      const parsed = JSON.parse(raw) as T;
      return { status: "success", provider, data: parsed };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
    }
  }

  return {
    status: "error",
    provider: status.activeProvider,
    message: lastErr || "AI provider request failed",
  };
}

export async function generateBilingualEditorialAssist(params: {
  originalLanguage: "en" | "hi";
  headline: string;
  description: string;
}) {
  const prompt = `
Analyze this discovered news item and return JSON with keys:
- "suggested_headline": neutral, crisp headline in the original language (${params.originalLanguage})
- "ai_summary": 2-sentence factual summary in the original language
- "english_headline": accurate English headline preserving all names, places, numbers, dates
- "english_summary": concise factual English summary
- "hindi_headline": natural journalistic Hindi (Devanagari) headline preserving all names, places, numbers, dates
- "hindi_summary": concise journalistic Hindi (Devanagari) summary

Never invent facts not present in the input.
Input Headline: ${params.headline}
Input Description: ${params.description}
`;

  return executeAIJsonPrompt<{
    suggested_headline: string;
    ai_summary: string;
    english_headline: string;
    english_summary: string;
    hindi_headline: string;
    hindi_summary: string;
  }>(prompt);
}

export async function translateArticleContent(params: {
  sourceLanguage: "en" | "hi";
  targetLanguage: "en" | "hi";
  headline: string;
  subheadline?: string;
  summary?: string;
  contentHtml: string;
}) {
  const targetName = params.targetLanguage === "hi" ? "Hindi (Devanagari script)" : "English";
  const prompt = `
Translate this news article into journalistic ${targetName}.
Strict rules:
1. Preserve all proper names, locations, numbers, dates, statistics, and quoted statements accurately.
2. Preserve basic HTML structure (<p>, <h2>, <h3>, <ul>, <li>, <blockquote>, <strong>, <em>) in content_html.
3. Do NOT fabricate, embellish, or omit facts.
4. Return strict JSON with keys:
   - "headline"
   - "subheadline"
   - "summary"
   - "content_html"
   - "seo_title" (max 60 chars)
   - "seo_description" (max 155 chars)

Headline: ${params.headline}
Subheadline: ${params.subheadline || ""}
Summary: ${params.summary || ""}
Content HTML: ${params.contentHtml}
`;

  return executeAIJsonPrompt<{
    headline: string;
    subheadline: string;
    summary: string;
    content_html: string;
    seo_title: string;
    seo_description: string;
  }>(prompt);
}

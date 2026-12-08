import fs from "node:fs";
import path from "node:path";
import cron from "node-cron";
import { runHourlyIngestionBatch } from "../src/lib/rss-ingestion";
import { publishDueScheduledArticles } from "../src/lib/scheduled-publisher";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const ingestionCron = process.env.INGESTION_CRON_EXPRESSION || "0 * * * *";
console.log(`[NEWZ LABEL Worker] Starting automated news discovery (${ingestionCron}) and scheduled publisher (* * * * *)...`);

// Every hour: fetch configured active RSS/API sources into Pending Approval queue
cron.schedule(ingestionCron, async () => {
  console.log(`[NEWZ LABEL Worker] Running scheduled hourly RSS discovery at ${new Date().toISOString()}`);
  try {
    const results = await runHourlyIngestionBatch("cron");
    console.log(`[NEWZ LABEL Worker] Completed batch across ${results.length} sources:`, results);
  } catch (err) {
    console.error("[NEWZ LABEL Worker] Hourly ingestion batch error:", err);
  }
});

// Every minute: publish scheduled editorial articles when scheduled_at <= NOW()
cron.schedule("* * * * *", async () => {
  try {
    const result = await publishDueScheduledArticles();
    if (result.publishedCount > 0) {
      console.log(`[NEWZ LABEL Worker] Published ${result.publishedCount} scheduled article(s):`, result.articleIds);
    }
  } catch (err) {
    console.error("[NEWZ LABEL Worker] Scheduled publisher error:", err);
  }
});

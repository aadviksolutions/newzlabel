import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Pool } from "pg";

function loadEnvFile() {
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
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

async function main() {
  loadEnvFile();
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set in .env.local or environment");
  }

  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes("localhost") ? false : { rejectUnauthorized: false },
  });

  try {
    console.log("Applying migration 001_initial_schema.sql...");
    const schemaSql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/migrations/001_initial_schema.sql"),
      "utf8"
    );
    await pool.query(schemaSql);

    console.log("Applying seed 003_seed_baseline.sql...");
    const seedSql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/migrations/003_seed_baseline.sql"),
      "utf8"
    );
    await pool.query(seedSql);

    console.log("Applying migration 004_editorial_upgrades.sql...");
    const upgradeSql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/migrations/004_editorial_upgrades.sql"),
      "utf8"
    );
    await pool.query(upgradeSql);

    console.log("Applying migration 005_translate_images_breaking_branding.sql...");
    const m005Sql = fs.readFileSync(
      path.resolve(
        process.cwd(),
        "supabase/migrations/005_translate_images_breaking_branding.sql"
      ),
      "utf8"
    );
    await pool.query(m005Sql);

    console.log("Applying migration 006_pending_content_and_hd_cleanup.sql...");
    const m006Sql = fs.readFileSync(
      path.resolve(
        process.cwd(),
        "supabase/migrations/006_pending_content_and_hd_cleanup.sql"
      ),
      "utf8"
    );
    await pool.query(m006Sql);

    // Seed Super Admin account idempotently
    const adminEmail = (process.env.SEED_SUPERADMIN_EMAIL || "admin@newzlabel.com").toLowerCase();
    const adminPass = process.env.SEED_SUPERADMIN_PASSWORD || "NewzLabel@2026!";
    const adminName = process.env.SEED_SUPERADMIN_NAME || "NEWZ LABEL Chief Editor";

    const roleRes = await pool.query("SELECT id FROM roles WHERE slug = 'super_admin' LIMIT 1");
    if (roleRes.rows.length > 0) {
      const roleId = roleRes.rows[0].id;
      const existing = await pool.query("SELECT id FROM users WHERE email = $1", [adminEmail]);
      if (existing.rows.length === 0) {
        const pwHash = hashPassword(adminPass);
        const inserted = await pool.query(
          `INSERT INTO users (email, password_hash, full_name, role_id, preferred_language, is_active, email_verified)
           VALUES ($1, $2, $3, $4, 'en', TRUE, TRUE) RETURNING id`,
          [adminEmail, pwHash, adminName, roleId]
        );
        // Link author profile for chief editor
        await pool.query(
          `INSERT INTO authors (user_id, name_en, name_hi, slug, designation_en, designation_hi, email)
           VALUES ($1, $2, 'मुख्य संपादक — न्यूज़ लेबल', 'chief-editor', 'Chief Editor', 'मुख्य संपादक', $3)
           ON CONFLICT (slug) DO NOTHING`,
          [inserted.rows[0].id, adminName, adminEmail]
        );
        console.log(`Created Super Admin account: ${adminEmail}`);
      } else {
        console.log(`Super Admin already exists: ${adminEmail}`);
      }
    }

    const counts = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM roles) AS roles,
        (SELECT COUNT(*) FROM permissions) AS permissions,
        (SELECT COUNT(*) FROM categories) AS categories,
        (SELECT COUNT(*) FROM subcategories) AS subcategories,
        (SELECT COUNT(*) FROM news_sources) AS news_sources,
        (SELECT COUNT(*) FROM static_pages) AS static_pages,
        (SELECT COUNT(*) FROM homepage_sections) AS homepage_sections,
        (SELECT COUNT(*) FROM navigation_menus) AS navigation_menus,
        (SELECT COUNT(*) FROM news_articles) AS news_articles
    `);
    console.log("Database verification counts:", counts.rows[0]);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Database setup failed:", err);
  process.exit(1);
});

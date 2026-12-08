import { Pool, PoolClient, QueryResult, QueryResultRow } from "pg";

declare global {
  var __newzlabelPool: Pool | undefined;
}

function getPool(): Pool {
  if (!globalThis.__newzlabelPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        "DATABASE_URL is not configured. Copy .env.example to .env.local and provide a valid PostgreSQL URI."
      );
    }
    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");

    globalThis.__newzlabelPool = new Pool({
      connectionString,
      max: 12,
      idleTimeoutMillis: 300_000,
      connectionTimeoutMillis: 25_000,
      keepAlive: true,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }
  return globalThis.__newzlabelPool;
}

function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = String((err as { code?: unknown }).code || "");
  const msg = String((err as { message?: unknown }).message || "");
  return (
    ["ENOTFOUND", "EAI_AGAIN", "ECONNRESET", "ETIMEDOUT", "ECONNREFUSED", "57P01"].includes(code) ||
    /ENOTFOUND|EAI_AGAIN|ECONNRESET|ETIMEDOUT|Connection terminated|timeout expired/i.test(msg)
  );
}

async function withDbRetry<T>(fn: () => Promise<T>): Promise<T> {
  const backoffMs = [1000, 2500, 4500, 7000, 9000];
  let lastErr: unknown;
  for (let attempt = 0; attempt <= backoffMs.length; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isTransientDbError(err) || attempt === backoffMs.length) throw err;
      await new Promise((r) => setTimeout(r, backoffMs[attempt]));
    }
  }
  throw lastErr;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  const pool = getPool();
  return withDbRetry(() => pool.query<T>(text, params));
}

export async function dbOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T | null> {
  const res = await dbQuery<T>(text, params);
  return res.rows[0] ?? null;
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = getPool();
  const client = await withDbRetry(() => pool.connect());

  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

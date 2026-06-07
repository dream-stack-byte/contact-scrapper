import { Pool } from "pg";
import type { Contact } from "./types.js";

/**
 * Idempotent schema setup. Safe to run on every invocation:
 *  - the enum is created only if missing (no CREATE TYPE IF NOT EXISTS exists),
 *  - the table + indexes use IF NOT EXISTS.
 */
const SCHEMA_SQL = `
DO $$ BEGIN
  CREATE TYPE contact_via AS ENUM ('mailto', 'text', 'obfuscated');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS contacts (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        TEXT,
    title       TEXT,
    email       TEXT        NOT NULL,
    source_url  TEXT        NOT NULL,
    via         contact_via NOT NULL,
    score       INTEGER     NOT NULL,
    reasons     TEXT[]      NOT NULL DEFAULT '{}',
    start_url   TEXT,
    scraped_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contacts_email      ON contacts (email);
CREATE INDEX IF NOT EXISTS idx_contacts_score      ON contacts (score DESC);
CREATE INDEX IF NOT EXISTS idx_contacts_scraped_at ON contacts (scraped_at);
`;

const COLUMNS_PER_ROW = 8;
/** Stay well under Postgres' 65535 bound parameters per statement. */
const MAX_ROWS_PER_INSERT = 1000;

/** True if any Postgres connection info is available in the environment. */
export function hasDbConfig(): boolean {
  return Boolean(
    process.env.DATABASE_URL ||
      process.env.PGHOST ||
      process.env.PGUSER ||
      process.env.PGDATABASE,
  );
}

function createPool(): Pool {
  // node-postgres reads standard PG* env vars automatically; DATABASE_URL
  // (a full connection string) takes precedence when provided.
  return process.env.DATABASE_URL
    ? new Pool({ connectionString: process.env.DATABASE_URL })
    : new Pool();
}

async function insertChunk(pool: Pool, rows: Contact[], startUrl: string) {
  const values: unknown[] = [];
  const tuples = rows.map((c, i) => {
    const o = i * COLUMNS_PER_ROW;
    values.push(
      c.name ?? null,
      c.title ?? null,
      c.email,
      c.sourceUrl,
      c.via,
      c.score,
      c.reasons,
      startUrl,
    );
    return (
      `($${o + 1}, $${o + 2}, $${o + 3}, $${o + 4}, ` +
      `$${o + 5}::contact_via, $${o + 6}, $${o + 7}::text[], $${o + 8})`
    );
  });

  const sql =
    `INSERT INTO contacts ` +
    `(name, title, email, source_url, via, score, reasons, start_url) ` +
    `VALUES ${tuples.join(", ")}`;

  await pool.query(sql, values);
}

/**
 * Persist ALL scraped contacts (no relevance filtering, no dedup) into the
 * `contacts` table, creating the schema if needed. Returns rows inserted.
 */
export async function saveToDatabase(
  contacts: Contact[],
  startUrl: string,
): Promise<number> {
  const pool = createPool();
  try {
    await pool.query(SCHEMA_SQL);
    if (contacts.length === 0) return 0;

    for (let i = 0; i < contacts.length; i += MAX_ROWS_PER_INSERT) {
      const chunk = contacts.slice(i, i + MAX_ROWS_PER_INSERT);
      await insertChunk(pool, chunk, startUrl);
    }
    return contacts.length;
  } finally {
    await pool.end();
  }
}

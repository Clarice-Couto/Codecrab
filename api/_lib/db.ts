import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

const DEFAULT_STAGES = [
  'NERD · térreo',
  'NERD · 1º andar',
  'NERD · 2º andar',
  'NERD · 3º andar',
  'Espaço Bradesco',
  'Banker 1',
  'Banker 2',
].map((name, i) => ({
  id: `etapa-${i + 1}`,
  name,
  order: i + 1,
  active: true,
  color: (['blue', 'red', 'yellow', 'green'] as const)[i % 4],
}));

let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

export function getPool(): Pool {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL não configurada. Conecte o Neon/Postgres na Vercel.');
  }
  const isLocal = /localhost|127\.0\.0\.1/.test(connectionString);
  pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });
  return pool;
}

export async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const p = getPool();
      await p.query(`
        CREATE TABLE IF NOT EXISTS config_stages (
          id TEXT PRIMARY KEY,
          stages JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_by TEXT NOT NULL DEFAULT 'seed'
        );

        CREATE TABLE IF NOT EXISTS participants (
          pid TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          first_name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          phone TEXT NOT NULL,
          code TEXT NOT NULL UNIQUE,
          consent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          consent_version TEXT NOT NULL,
          opt_in BOOLEAN NOT NULL DEFAULT FALSE,
          opt_in_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS marks (
          mark_id TEXT PRIMARY KEY,
          pid TEXT NOT NULL REFERENCES participants(pid) ON DELETE CASCADE,
          code TEXT NOT NULL,
          stage_id TEXT NOT NULL,
          by_email TEXT NOT NULL,
          by_name TEXT NOT NULL,
          at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          client_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          undone BOOLEAN NOT NULL DEFAULT FALSE,
          undone_by TEXT,
          undone_at TIMESTAMPTZ
        );

        CREATE INDEX IF NOT EXISTS idx_marks_pid ON marks(pid);
        CREATE INDEX IF NOT EXISTS idx_marks_by ON marks(by_email);

        CREATE TABLE IF NOT EXISTS audit_logs (
          id BIGSERIAL PRIMARY KEY,
          type TEXT NOT NULL,
          actor TEXT NOT NULL,
          pid TEXT,
          mark_id TEXT,
          code TEXT,
          stage_id TEXT,
          at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await p.query(
        `INSERT INTO config_stages (id, stages, updated_by) VALUES ('stages', $1::jsonb, 'seed') ON CONFLICT (id) DO NOTHING`,
        [JSON.stringify(DEFAULT_STAGES)],
      );
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<QueryResult<T>> {
  await ensureSchema();
  return getPool().query<T>(text, params);
}

export async function withTx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

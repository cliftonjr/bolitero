import { Pool as NeonPool } from "@neondatabase/serverless";
import {
  drizzle as drizzleNeon,
  type NeonDatabase,
} from "drizzle-orm/neon-serverless";
import {
  drizzle as drizzleNodePg,
  type NodePgDatabase,
} from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";
import * as schema from "./schema";

export type DbDriver = "pg" | "neon";
export type BoliteroDatabase = NeonDatabase<typeof schema>;

interface ClosablePool {
  end(): Promise<void>;
}

const LOCAL_DB_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

let cachedPool: ClosablePool | null = null;
let cachedDb: BoliteroDatabase | null = null;
let cachedDriver: DbDriver | null = null;

export function isDatabaseConfigured(
  databaseUrl: string | undefined = process.env.DATABASE_URL
): boolean {
  return Boolean(databaseUrl?.trim());
}

export function extractDatabaseHostname(connectionString: string): string | null {
  try {
    const parsed = new URL(connectionString.trim());
    if (!parsed.hostname) {
      return null;
    }
    return parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  } catch {
    return null;
  }
}

export function isLocalDatabaseUrl(connectionString: string): boolean {
  const hostname = extractDatabaseHostname(connectionString);
  if (!hostname) {
    return false;
  }
  return LOCAL_DB_HOSTS.has(hostname);
}

/**
 * Selecciona el driver SQL según DB_DRIVER o el host de DATABASE_URL:
 * - "pg" (node-postgres) para PostgreSQL local (localhost, 127.0.0.1, ::1) o DB_DRIVER=pg.
 * - "neon" (@neondatabase/serverless Pool) para Neon / producción o DB_DRIVER=neon.
 */
export function resolveDbDriver(
  connectionString: string,
  driverOverride: string | undefined = process.env.DB_DRIVER
): DbDriver {
  const normalizedOverride = driverOverride?.trim().toLowerCase();
  if (normalizedOverride) {
    if (normalizedOverride === "pg" || normalizedOverride === "neon") {
      return normalizedOverride;
    }
    throw new Error(
      `DB_DRIVER inválido: '${driverOverride}'. Valores permitidos: 'pg' o 'neon'.`
    );
  }

  return isLocalDatabaseUrl(connectionString) ? "pg" : "neon";
}

export function getActiveDbDriver(): DbDriver | null {
  return cachedDriver;
}

export function getDb(): BoliteroDatabase {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL no está configurada en el entorno del servidor.");
  }

  if (!cachedDb) {
    const driver = resolveDbDriver(connectionString, process.env.DB_DRIVER);
    cachedDriver = driver;

    if (driver === "pg") {
      const pool = new PgPool({ connectionString });
      const nodePgDb: NodePgDatabase<typeof schema> = drizzleNodePg(pool, {
        schema,
      });
      cachedPool = pool;
      cachedDb = nodePgDb as unknown as BoliteroDatabase;
    } else {
      const pool = new NeonPool({ connectionString });
      cachedPool = pool;
      cachedDb = drizzleNeon(pool, { schema });
    }
  }

  return cachedDb;
}

export async function closeDb(): Promise<void> {
  if (cachedPool) {
    await cachedPool.end();
    cachedPool = null;
    cachedDb = null;
    cachedDriver = null;
  }
}

export { schema };

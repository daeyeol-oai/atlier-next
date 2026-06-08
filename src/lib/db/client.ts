import "server-only";

import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { migrations } from "@/lib/db/schema";
import { seedReferenceData } from "@/lib/db/seed";

declare global {
  var __atlierDatabase: DatabaseSync | undefined;
}

export function resolveDatabasePath(): string {
  return (
    process.env.DATABASE_PATH?.trim() ||
    process.env.SQLITE_PATH?.trim() ||
    join(process.cwd(), "data", "atlier.db")
  );
}

export function createDatabase(location = resolveDatabasePath()): DatabaseSync {
  if (location !== ":memory:") mkdirSync(dirname(location), { recursive: true });

  const db = new DatabaseSync(location);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  if (location !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  migrateDatabase(db);
  seedReferenceData(db);
  return db;
}

export function getDb(): DatabaseSync {
  if (!globalThis.__atlierDatabase) globalThis.__atlierDatabase = createDatabase();
  return globalThis.__atlierDatabase;
}

export function closeDatabase(): void {
  globalThis.__atlierDatabase?.close();
  globalThis.__atlierDatabase = undefined;
}

export function withTransaction<T>(operation: (db: DatabaseSync) => T, db = getDb()): T {
  db.exec("BEGIN IMMEDIATE;");
  try {
    const result = operation(db);
    db.exec("COMMIT;");
    return result;
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
}

function migrateDatabase(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const hasMigration = db.prepare("SELECT 1 FROM schema_migrations WHERE version = ?");
  const recordMigration = db.prepare(
    "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
  );

  for (const migration of migrations) {
    db.exec("BEGIN IMMEDIATE;");
    try {
      if (hasMigration.get(migration.version)) {
        db.exec("COMMIT;");
        continue;
      }
      db.exec(migration.sql);
      recordMigration.run(migration.version, migration.name, new Date().toISOString());
      db.exec("COMMIT;");
    } catch (error) {
      db.exec("ROLLBACK;");
      throw error;
    }
  }
}

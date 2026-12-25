import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

// Next bundles pages and API routes separately, so the connection is kept on globalThis.
const store = globalThis as unknown as { synapseDb?: DatabaseSync };

/** Opened on first use, so a build never touches the file. */
export function db(): DatabaseSync {
  if (store.synapseDb) return store.synapseDb;
  const file = path.resolve(process.env.SYNAPSE_DB || "data/synapse.db");
  mkdirSync(path.dirname(file), { recursive: true });
  const conn = new DatabaseSync(file);
  conn.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS usage (
      day TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      count INTEGER NOT NULL,
      PRIMARY KEY (day, user_id, kind)
    );
  `);
  return (store.synapseDb = conn);
}

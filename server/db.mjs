import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedDatabase } from './seed.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const schemaSql = fs.readFileSync(path.join(here, 'schema.sql'), 'utf8');
const defaultDbPath = path.resolve(here, '..', 'data', 'khan-villa.db');

export function openDatabase(dbPath = process.env.KV_DB_PATH || defaultDbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 3000;');
  db.exec(schemaSql);
  const count = db.prepare('SELECT COUNT(*) AS count FROM staff').get();
  if (Number(count.count) === 0) {
    withTransaction(db, () => seedDatabase(db));
  }
  return db;
}

export function withTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // rollback failure should not hide the original error
    }
    throw error;
  }
}

export function resetDatabase(db) {
  db.exec('PRAGMA foreign_keys = OFF;');
  try {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all();
    for (const { name } of tables) {
      db.exec(`DROP TABLE IF EXISTS "${String(name).replace(/"/g, '""')}"`);
    }
    db.exec(schemaSql);
    db.exec('PRAGMA foreign_keys = ON;');
    withTransaction(db, () => seedDatabase(db));
  } catch (error) {
    db.exec('PRAGMA foreign_keys = ON;');
    throw error;
  }
}

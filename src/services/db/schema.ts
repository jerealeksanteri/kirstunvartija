import type { Db } from './types';

/** One entry per schema version, one statement per string. Released entries are never edited; add a new one. */
export const MIGRATIONS: readonly (readonly string[])[] = [
  [
    'CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT',
    'CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL) STRICT',
    'CREATE TABLE standard_refs (reference TEXT PRIMARY KEY, name TEXT NOT NULL, archived INTEGER NOT NULL CHECK (archived IN (0, 1))) STRICT',
    "CREATE TABLE events (id TEXT PRIMARY KEY, reference TEXT NOT NULL REFERENCES standard_refs (reference), name TEXT NOT NULL, start TEXT NOT NULL, due TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('unchecked', 'checked'))) STRICT",
    'CREATE TABLE links (id TEXT PRIMARY KEY, event_id TEXT REFERENCES events (id) ON DELETE CASCADE, reference TEXT REFERENCES standard_refs (reference), label TEXT NOT NULL, due TEXT NOT NULL, url TEXT NOT NULL, phone TEXT NOT NULL, amount_cents INTEGER NOT NULL, locked INTEGER NOT NULL CHECK (locked IN (0, 1)), saved_at INTEGER NOT NULL, CHECK (event_id IS NULL OR reference IS NULL)) STRICT',
    'CREATE TABLE decisions (event_id TEXT NOT NULL REFERENCES events (id) ON DELETE CASCADE, position INTEGER NOT NULL, type TEXT NOT NULL, payment_id TEXT, registrant_id TEXT, note TEXT, PRIMARY KEY (event_id, position)) STRICT',
    'CREATE TABLE mappings (event_id TEXT PRIMARY KEY REFERENCES events (id) ON DELETE CASCADE, json TEXT NOT NULL) STRICT',
    'CREATE TABLE used_payments (payment_id TEXT NOT NULL, event_id TEXT NOT NULL REFERENCES events (id) ON DELETE CASCADE, PRIMARY KEY (payment_id, event_id)) STRICT',
    'CREATE INDEX links_event ON links (event_id)',
    'CREATE INDEX events_reference ON events (reference)',
  ],
  [
    'CREATE TABLE debts (id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events (id) ON DELETE CASCADE, registrant_id TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK (amount_cents > 0), note TEXT NOT NULL, created TEXT NOT NULL, UNIQUE (event_id, registrant_id)) STRICT',
    "CREATE TABLE debt_contacts (debt_id TEXT NOT NULL REFERENCES debts (id) ON DELETE CASCADE, position INTEGER NOT NULL, date TEXT NOT NULL, type TEXT NOT NULL CHECK (type IN ('reminder', 'collection', 'other')), PRIMARY KEY (debt_id, position)) STRICT",
  ],
];

export const SCHEMA_VERSION: number = MIGRATIONS.length;

export async function userVersion(db: Db): Promise<number> {
  const [row] = await db.select('PRAGMA user_version');
  return Number(row?.user_version);
}

/** Runs the missing migrations, each in its own transaction together with its version number. */
export async function upgradeSchema(db: Db, migrations: typeof MIGRATIONS = MIGRATIONS): Promise<void> {
  for (let version = await userVersion(db); version < migrations.length; version++) {
    // A PRAGMA takes no parameters; the number is ours.
    await db.batch([...migrations[version]!, `PRAGMA user_version = ${version + 1}`].map((sql) => ({ sql })));
  }
}

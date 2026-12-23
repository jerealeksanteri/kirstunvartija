# Vakioviitteet and Database Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give vakioviitteet and events their own page and store everything in a local SQLite database, moving the treasurer's existing data over without losing any of it, ready to release as 2.0.0.

**Architecture:** A small Rust crate opens the database, reads rows and runs a list of writes as one transaction. TypeScript owns the schema, the rules and the startup decisions. All data is loaded into one immutable `AppData` at startup; a change makes a new `AppData`, and the difference between old and new becomes one transaction in an ordered write queue. The browser build uses the same store without SQLite.

**Tech Stack:** TypeScript, Vite, Vitest (`node:sqlite` in tests), Tauri 2, Rust with `rusqlite` 0.44 (`bundled`).

**Spec:** `docs/superpowers/specs/2026-12-23-vakioviitteet-tietokanta-design.md`

## Global Constraints

- **Only what the treasurer has saved is stored.** Dropped files, registrant lists, payer names and results stay in memory.
- **Never change:** Tauri identifier, WiX upgrade code, the keys in `STORAGE_KEYS`, settings-file field names (`app: 'mobilepay-helper'`, `taxman`), and anything in `src/domain/bookkeeping/`. `git diff --stat main -- src/domain/bookkeeping` shows nothing.
- **Real data:** never open or print it. Never start a *release* build on a machine where the treasurer uses the app: it would migrate the real data. Use `npm run desktop:dev` (own database `kirstunvartija-dev.db`, own `localStorage` origin) or the browser.
- **Invented data only:** Esimerkkiyhdistys ry, sales points 12345 / 23456 / 34567, names such as Testi Asiakas, `@example.com`, IBAN `FI21 1234 5600 0007 85`.
- Domain modules are pure: no DOM, clock or storage; `today`, `now` and `newId` are parameters. Money is integer cents in the database.
- In the test lists, `…` as a test's body means that its name (with the comment beside it) is the whole assertion.
- SQL values are always parameters. One statement per string.
- User-facing text is Finnish. The task that adds a message also adds its row to `docs/kayttoohje.md` and its fragment to `MESSAGES` in `src/docs.test.ts`, and removes both for a message that disappears.
- Commits are plain sentences **without trailers**. Checks at every commit: `npm run typecheck && npm test && npm run build`.

## Review Focus

1. A saved link is deleted, then its event, and then "Kumoa" is pressed: the link must not come back, and later saves must still work (Task 4 test).
2. Two years of an event have the same name, so "avoin tapahtuma Pikkujoulut" says nothing: the message must show the dates too (Task 9 test).
3. Old saved links share an id or hold a fractional `savedAt`: the migration must still finish, not fail on every start (Task 5 test).
4. A transfer file has a link to some other website: it must be left out, because the treasurer mails these links (Task 12 test).
5. "Yritä uudelleen" or a reload while the app still holds the database: it must not report itself as the other window (Task 1 test).

## Decisions made in this plan

The design leaves these open. They are listed so that the reviewer can object before anything is built.

- **A third bridge command, `db_open(create)`.** The app must be able to look for the file without creating it; otherwise a missing database would become an empty one.
- **The marker `mph-database-v1` beside a database whose migration is not finished** (for example a 0-byte file) counts as a missing database, not as a first launch.
- **"Aloita alusta" and "Palauta vanhat" never touch a finished database.** If the file has reappeared, it is opened as it is.
- **Old rows that do not fit are left out, counted, and named by vakioviite** in the migration notice (the user's decision, 23.12.2026). `mph-taxman-v1` is deleted after the migration, so a skipped decision is gone for good, and the notice stays until **Selvä** is pressed. It shows only counts and reference numbers, never text from the old rows. A row without a readable reference is only counted.
- **Old settings that cannot be read** get their own sentence, because they have no vakioviite.
- **Direct links lose their old `start` date**, because the design's `links` table has none.
- **Transfers for an unselected event are counted in the notice only when a selected event has the same reference.** Today only MobilePay payments are counted. This follows "eikä siitä kerrottu" in the design without changing references that have one event.
- **A payment is remembered as used when its decision is removed by "Sulje tarkistamatta" too**, because its own event is then unknown.
- **Block reasons** are checked in this order: no due date, no links, not yet due.
- **Browser preview** keeps its data in `sessionStorage`, so it survives a reload but not closing the tab.

## File Structure

| File | Responsibility |
|---|---|
| `src-tauri/db/` (new crate `kirstunvartija-db`) | Open, read, transactional write. No Tauri dependency, so CI tests it in seconds |
| `src-tauri/src/lib.rs` | Three thin commands around the crate |
| `src/domain/catalogue.ts` | Vakioviitteet and events: types and rules |
| `src/domain/links.ts` | Link targets, saving, undo, list rows |
| `src/domain/data.ts` | `AppData`, everything the app stores |
| `src/domain/legacy/{saved-link,group,migrate}.ts` | Old link format, one event per old reference, old data → `AppData` |
| `src/domain/transfer.ts` | Settings file version 4: write, check, merge |
| `src/domain/taxman/own-event.ts`, `lifecycle.ts` | Which event a payment belongs to; check, close, reopen |
| `src/services/db/{types,schema,read,write}.ts` | Contract, schema, rows → `AppData`, `AppData` difference → statements |
| `src/services/db/{tauri,node}.ts`, `node-sqlite.d.ts` | Real bridge, test bridge |
| `src/services/{queue,store,startup,legacy,preview}.ts` | Ordered writes, in-memory store, startup states, old `localStorage`, browser preview |
| `src/main.ts` → boot only; `src/app.ts` | The former `main.ts` content |
| `src/ui/{start-view,save-notice,event-dialog}.ts`, `src/ui/references/view.ts` | Error screen, write-failure notice, "+ Uusi" window, Vakioviitteet page |

---

### Task 1: The Rust bridge

**Files:**
- Create: `src-tauri/db/Cargo.toml`, `src-tauri/db/src/lib.rs`
- Modify: `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/Cargo.lock`, `.github/workflows/ci.yml`, `.github/workflows/release.yml` (job `test`)

**Interfaces:**
- Produces (crate): `pub fn file_name(dev: bool) -> &'static str`; `pub struct Database` with `open(path: &Path, create: bool) -> Result<Database, OpenError>`, `select(&self, sql: &str, params: &[Value]) -> Result<Vec<Map<String, Value>>, String>`, `batch(&mut self, statements: &[Statement]) -> Result<(), String>`; `pub fn reopen(slot: &mut Option<Database>, path: &Path, create: bool) -> Result<(), OpenError>`; `pub struct Statement { sql: String, params: Vec<Value> }` (Deserialize, `params` defaults to empty); `pub struct OpenError { kind: OpenErrorKind, path: String, detail: String }` (Serialize), `OpenErrorKind` = `missing | locked | failed` in lowercase. `Value` is `serde_json::Value`.
- Produces (commands): `db_open({ create }) → string` (the file's path) or rejects with `OpenError`; `db_select({ sql, params }) → Row[]`; `db_batch({ statements }) → null`.

- [ ] **Step 1: Set up the crate**

`src-tauri/db/Cargo.toml`: name `kirstunvartija-db`, version `0.0.0`, edition `2024`, `rusqlite = { version = "0.44", features = ["bundled"] }`, `serde` with `derive`, `serde_json`; dev-dependency `tempfile = "3"`. In `src-tauri/Cargo.toml` add `[workspace]` with `members = ["db"]` and the dependency `kirstunvartija-db = { path = "db" }`.

- [ ] **Step 2: Write the failing tests** in `src-tauri/db/src/lib.rs`

```rust
#[test] fn a_failing_statement_undoes_the_whole_batch() {
  let (_dir, mut db) = temp_db();
  db.batch(&[sql("CREATE TABLE t (n INTEGER NOT NULL) STRICT"), sql("INSERT INTO t VALUES (1)")]).unwrap();
  let err = db.batch(&[sql("INSERT INTO t VALUES (2)"), sql("PRAGMA user_version = 7"), sql("INSERT INTO t VALUES (NULL)")]);
  assert!(err.is_err());
  assert_eq!(count(&db, "t"), 1);
  assert_eq!(user_version(&db), 0);
  db.batch(&[sql("INSERT INTO t VALUES (3)")]).unwrap(); // no transaction was left open
  assert_eq!(count(&db, "t"), 2);
}
#[test] fn looking_for_a_missing_file_does_not_create_it() {
  let dir = tempfile::tempdir().unwrap();
  let path = dir.path().join("x.db");
  assert_eq!(Database::open(&path, false).err().unwrap().kind, OpenErrorKind::Missing);
  assert!(!path.exists());
}
#[test] fn a_second_opener_is_refused_until_the_first_closes() {
  let (dir, db) = temp_db();
  let path = dir.path().join("x.db");
  assert_eq!(Database::open(&path, true).err().unwrap().kind, OpenErrorKind::Locked);
  drop(db);
  assert!(Database::open(&path, false).is_ok());
}
#[test] fn opening_again_in_the_same_app_does_not_meet_its_own_lock() {
  let (dir, db) = temp_db();
  let mut slot = Some(db);
  assert!(reopen(&mut slot, &dir.path().join("x.db"), false).is_ok());
  assert!(slot.is_some());
}
#[test] fn a_file_that_is_not_a_database_fails_and_is_left_alone() {
  // write b"not a database …" (over 100 bytes), open → kind Failed, `path` is the file's path, bytes unchanged
}
#[test] fn data_survives_closing_and_opening() { /* write, drop, open(false), read the row */ }
#[test] fn protective_settings_are_on() {
  // PRAGMA foreign_keys = 1, secure_delete = 1, journal_mode = "delete"
}
#[test] fn select_refuses_to_write() { /* select("DELETE FROM t") is Err and the row is still there */ }
#[test] fn values_keep_their_type() { /* null, 1766450000000, 1.5, "ä" go in as parameters and come back equal */ }
#[test] fn development_has_its_own_file() {
  assert_eq!(file_name(true), "kirstunvartija-dev.db");
  assert_eq!(file_name(false), "kirstunvartija.db");
}
```

Helpers: `temp_db()` opens `x.db` in a new `tempdir` with `create: true`; `sql(s)` makes a `Statement` without parameters.

- [ ] **Step 3: Run them and see them fail**

Run: `cargo test --manifest-path src-tauri/Cargo.toml -p kirstunvartija-db`
Expected: does not compile, `Database` not found.

- [ ] **Step 4: Implement the crate**

`open`: `missing` when `!create && !path.exists()`; with `create`, make the parent folder. Flags `READ_WRITE | NO_MUTEX`, plus `CREATE` only when asked. Busy timeout 1 s. Then exactly this order, which takes the file for this app and keeps it:

```sql
PRAGMA locking_mode=EXCLUSIVE; PRAGMA journal_mode=DELETE; PRAGMA journal_size_limit=0; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; BEGIN EXCLUSIVE; COMMIT;
```

`DatabaseBusy` and `DatabaseLocked` → `locked`; every other error → `failed`. `select` refuses a statement whose `readonly()` is false. `batch` uses `Connection::transaction()`, `execute`s each statement and commits; any error returns before the commit, and dropping the transaction rolls back. A parameter that is an array or object is an error. `reopen` sets the slot to `None` before it opens, so a retry or a reload does not meet its own lock; after an error the slot stays empty.

- [ ] **Step 5: Add the commands** in `src-tauri/src/lib.rs`

State: `Mutex<Option<Database>>`. All three are `#[tauri::command(async)]`, so a slow disk does not freeze the window. `db_open` calls `reopen`. Path: `app.path().app_local_data_dir()` joined with `file_name(cfg!(debug_assertions) || tauri::is_dev())`. Without an open database the other two return an error. Register them with `invoke_handler`; the capability file does not change, because the app's own commands are allowed by default.

- [ ] **Step 6: Run the tests and compile the app**

Run: `cargo test --manifest-path src-tauri/Cargo.toml -p kirstunvartija-db && npm run build && cargo check --manifest-path src-tauri/Cargo.toml`
Expected: 10 tests pass, and the check finishes without errors.

- [ ] **Step 7: Run the Rust tests in CI**

Add to `ci.yml` a job `bridge` (ubuntu-latest: checkout, `dtolnay/rust-toolchain@stable`, `Swatinem/rust-cache@v2` with `workspaces: './src-tauri -> target'`), and the same toolchain and command as steps in the release workflow's `test` job:

```yaml
- run: cargo test --manifest-path src-tauri/Cargo.toml -p kirstunvartija-db --locked
```

- [ ] **Step 8: Commit**

```bash
git add src-tauri .github/workflows
git commit -m "Add a small SQLite bridge that writes everything or nothing"
```

---

### Task 2: Schema, reading and writing

**Files:**
- Create: `src/domain/catalogue.ts` (types only), `src/domain/data.ts`, `src/services/db/types.ts`, `schema.ts`, `read.ts`, `write.ts`, `node.ts`, `node-sqlite.d.ts`
- Modify: `package.json` (`engines.node` → `>=22.13`, where `node:sqlite` needs no flag)
- Test: `src/services/db/db.test.ts`

**Interfaces:**
- Consumes: `Settings`, `parseSettings`, `validateSettings`; `TaxmanState`, `parseState`, `emptyState`.
- Produces:

```ts
// domain/catalogue.ts
export type EventStatus = 'unchecked' | 'checked';
export interface StandardRef { readonly reference: string; readonly name: string; readonly archived: boolean }
export interface EventItem { readonly id: string; readonly reference: string; readonly name: string; readonly start: string; readonly due: string; readonly status: EventStatus }
/** At most one of eventId and reference is set. */
export interface LinkItem { readonly id: string; readonly eventId: string | null; readonly reference: string | null; readonly label: string; readonly due: string; readonly url: string; readonly phone: string; readonly amountCents: number; readonly lock: boolean; readonly savedAt: number }
export interface Catalogue { readonly refs: readonly StandardRef[]; readonly events: readonly EventItem[]; readonly links: readonly LinkItem[] }
// domain/data.ts
export interface UsedPayment { readonly paymentId: string; readonly eventId: string }
export interface AppData extends Catalogue { readonly settings: Settings | null; readonly taxman: TaxmanState; readonly used: readonly UsedPayment[] }
export function emptyData(): AppData;
// services/db/types.ts
export type SqlValue = string | number | null;
export type Row = Readonly<Record<string, SqlValue>>;
export interface Statement { readonly sql: string; readonly params?: readonly SqlValue[] }
export interface Db { select(sql: string, params?: readonly SqlValue[]): Promise<Row[]>; batch(statements: readonly Statement[]): Promise<void> }
// services/db/schema.ts
export const SCHEMA_VERSION: number;
export const MIGRATIONS: readonly (readonly string[])[];
export function userVersion(db: Db): Promise<number>;
export function upgradeSchema(db: Db, migrations?: typeof MIGRATIONS): Promise<void>;
// services/db/read.ts, write.ts, node.ts
export function loadAll(db: Db): Promise<AppData>;          // throws when a row cannot be read
export function readMeta(db: Db, key: string): Promise<string | null>;
export function diffStatements(prev: AppData, next: AppData): Statement[];
export function clearStatements(): Statement[];             // empties every table, children first
export function metaStatement(key: string, value: string | null): Statement;   // null deletes
export function openNodeDb(path?: string): Db & { close(): void };             // tests only
```

`TaxmanState` keeps its shape; its keys are event ids from Task 8 on.

- [ ] **Step 1: Write the failing tests**

`full` is an `AppData` fixture with settings, refs 1834 and 1847 (archived), events `e26` and `e27` on 1834, one link per event, one direct link on 1847, one link without either, two decisions and a mapping on `e27`, and one used payment on `e26`.

```ts
it('gives back exactly what was written', async () => {
  await db.batch(diffStatements(emptyData(), full));
  expect(await loadAll(db)).toEqual(full);
});
it('writes only what changed', () => {
  const next = { ...full, refs: full.refs.map((r) => (r.reference === '1834' ? { ...r, name: 'Uusi' } : r)) };
  expect(diffStatements(full, next)).toHaveLength(1);
  expect(diffStatements(full, full)).toEqual([]);
});
it('renaming an event keeps its links, decisions, mapping and used payments', async () => {
  // batch full, then the diff to a renamed e27 → loadAll equals the renamed data
});
it('deleting an event deletes everything under it', async () => {
  await db.batch([{ sql: 'DELETE FROM events WHERE id = ?', params: ['e26'] }]);
  const d = await loadAll(db);
  expect(d.links.some((l) => l.eventId === 'e26')).toBe(false);
  expect(d.used).toEqual([]);
});
it('a decision list is replaced as a whole and keeps its order', async () => { /* remove the first of two, add a third */ });
it('undoes the whole batch when one statement fails', async () => {
  await expect(db.batch([metaStatement('a', '1'), { sql: 'INSERT INTO nope VALUES (1)' }])).rejects.toThrow();
  expect(await readMeta(db, 'a')).toBeNull();
});
it('refuses a link that belongs to both an event and a reference', async () => { /* CHECK → rejects */ });
it('a failing schema step leaves the version and the earlier data as they were', async () => {
  await expect(upgradeSchema(db, [...MIGRATIONS, ['CREATE TABLE extra (a TEXT) STRICT', 'BROKEN']])).rejects.toThrow();
  expect(await userVersion(db)).toBe(SCHEMA_VERSION);
  expect(await loadAll(db)).toEqual(full);
});
it.each(['{', '{}'])('stored settings that cannot be read are an error, not a first launch', async (json) => {
  await db.batch([{ sql: 'INSERT INTO settings (id, json) VALUES (1, ?)', params: [json] }]);
  await expect(loadAll(db)).rejects.toThrow();
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run src/services/db`
Expected: FAIL, modules not found.

- [ ] **Step 3: Write the schema** as `MIGRATIONS[0]`, one string per statement

```sql
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT
CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL) STRICT
CREATE TABLE standard_refs (reference TEXT PRIMARY KEY, name TEXT NOT NULL, archived INTEGER NOT NULL CHECK (archived IN (0, 1))) STRICT
CREATE TABLE events (id TEXT PRIMARY KEY, reference TEXT NOT NULL REFERENCES standard_refs (reference), name TEXT NOT NULL, start TEXT NOT NULL, due TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('unchecked', 'checked'))) STRICT
CREATE TABLE links (id TEXT PRIMARY KEY, event_id TEXT REFERENCES events (id) ON DELETE CASCADE, reference TEXT REFERENCES standard_refs (reference), label TEXT NOT NULL, due TEXT NOT NULL, url TEXT NOT NULL, phone TEXT NOT NULL, amount_cents INTEGER NOT NULL, locked INTEGER NOT NULL CHECK (locked IN (0, 1)), saved_at INTEGER NOT NULL, CHECK (event_id IS NULL OR reference IS NULL)) STRICT
CREATE TABLE decisions (event_id TEXT NOT NULL REFERENCES events (id) ON DELETE CASCADE, position INTEGER NOT NULL, type TEXT NOT NULL, payment_id TEXT, registrant_id TEXT, note TEXT, PRIMARY KEY (event_id, position)) STRICT
CREATE TABLE mappings (event_id TEXT PRIMARY KEY REFERENCES events (id) ON DELETE CASCADE, json TEXT NOT NULL) STRICT
CREATE TABLE used_payments (payment_id TEXT NOT NULL, event_id TEXT NOT NULL REFERENCES events (id) ON DELETE CASCADE, PRIMARY KEY (payment_id, event_id)) STRICT
CREATE INDEX links_event ON links (event_id)
CREATE INDEX events_reference ON events (reference)
```

`upgradeSchema` runs each missing migration as one batch that ends with `PRAGMA user_version = N`.

- [ ] **Step 4: Implement reading and writing**

`diffStatements` compares per key. Deletes go children first (`used_payments`, `mappings`, `decisions`, `links`, `events`), then inserts and updates parents first, and `standard_refs` are deleted last: until the updates have run, a moved link or event still points to its old reference. Use `INSERT … ON CONFLICT (…) DO UPDATE SET …`, **never `INSERT OR REPLACE`**: replacing an event row would delete its links through the cascade. An event's decisions are deleted and inserted again with new positions. `loadAll` orders links by `saved_at DESC, rowid`, refs by `compareRefs`, events by `rowid`; settings go through `parseSettings` and `validateSettings`, and a null result throws.

`node.ts` wraps `DatabaseSync` with `BEGIN`/`COMMIT`/`ROLLBACK`. `node-sqlite.d.ts` declares only the used part of `node:sqlite`; `@types/node` would change the global types of the whole app.

- [ ] **Step 5: Run the checks**

Run: `npm run typecheck && npm test && npm run build`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add src/domain src/services/db package.json package-lock.json
git commit -m "Add the database schema and write only what changed in one transaction"
```

---

### Task 3: Rules for vakioviitteet and events

**Files:**
- Modify: `src/domain/catalogue.ts`, `src/domain/format.ts` (add `isIsoDate(s: string): boolean`, true only for a real date)
- Test: `src/domain/catalogue.test.ts`, `src/domain/format.test.ts`

**Interfaces:**
- Consumes: Task 2 types, `checkReference`, `normaliseRef`, `checkStart`.
- Produces (`T extends Catalogue`):

```ts
export type Outcome<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly errors: Readonly<Record<string, string>> };
export function saveRef<T>(d: T, input: { original: string | null; reference: string; name: string }): Outcome<T>;   // error keys: reference, name
export function deleteRef<T>(d: T, reference: string): Outcome<T>;                                                    // error key: reference
export function setArchived<T>(d: T, reference: string, archived: boolean): T;
export function saveEvent<T>(d: T, input: { id: string | null; reference: string; name: string; start: string; due: string; attachLinks: boolean }, newId: () => string): Outcome<T> & { readonly id?: string };  // error keys: reference, name, start, due
export function deleteEvent(d: AppData, id: string): AppData;
export function deletionCounts(d: AppData, id: string): { links: number; decisions: number; used: number };
export function compareEvents(a: EventItem, b: EventItem): number;     // reference (compareRefs), start, id
export function eventSpan(e: EventItem): string;                       // '1.11.2026–30.11.2026' | 'alkaen 1.11.2026' | 'eräpäivä 30.11.2026' | ''
export function eventTitle(e: EventItem, all: readonly EventItem[]): string;   // name; plus ' (span)' when another event has the reference
export function eventLabel(e: EventItem, all: readonly EventItem[]): string;   // 'Pikkujoulut (viite 1834)' or 'Pikkujoulut (viite 1834, span)'
```

- [ ] **Step 1: Write the failing tests**, one per rule, with these exact messages

| Situation | Key: message |
|---|---|
| Blank number | `reference`: `Anna vakioviite.` |
| Wrong check digit, letters, length | `reference`: the existing `checkReference` error; checked again after leading zeros are dropped, so `0019` fails |
| Number already in the list, also archived, also as `01834` | `reference`: `Vakioviite on jo luettelossa.` |
| Blank name | `name`: `Anna vakioviitteelle nimi.` |
| Number changed while it has events or direct links | `reference`: `Numeroa ei voi muuttaa, kun viitteellä on tapahtumia tai linkkejä.` |
| Deleting such a reference | `reference`: `Vakioviitettä ei voi poistaa, kun sillä on tapahtumia tai linkkejä. Arkistoi se.` |
| Event without a name / start | `name`: `Anna tapahtumalle nimi.` / `start`: `Anna aloituspäivä.` |
| Start after due | `start`: `Aloituspäivä ei voi olla eräpäivän jälkeen.` |
| Same reference and start as another event | `start`: `Samalla vakioviitteellä on jo tapahtuma, joka alkaa samana päivänä.` |
| Reference changed on an event that has links | `reference`: `Viitettä ei voi vaihtaa, kun tapahtumalla on linkkejä.` |

And these behaviours:

```ts
it('stores the number without leading zeros and spaces', …);            // ' 0 18 34' → '1834'
it('saving an event without changes is allowed', …);                    // its own start is not a duplicate
it('a first event takes the direct links only when asked', () => {
  // attachLinks true: both links get eventId, reference null, due ''; a label equal to the event's name becomes ''
  // attachLinks false: links unchanged
});
it('a later event never takes direct links', …);                        // attachLinks true is ignored
it('deleting an event deletes its links, decisions, mapping and used payments and nothing else', …);
it('events of one reference are told apart by dates', () => {
  expect(eventLabel(e26, [e26])).toBe('Pikkujoulut (viite 1834)');
  expect(eventLabel(e26, [e26, e27])).toBe('Pikkujoulut (viite 1834, 1.11.2026–30.11.2026)');
  expect(eventTitle(e26, [e26, e27])).toBe('Pikkujoulut (1.11.2026–30.11.2026)');
});
it('an event without a start sorts first within its reference', …);
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run src/domain/catalogue.test.ts src/domain/format.test.ts`
Expected: FAIL, functions not exported.

- [ ] **Step 3: Implement, run all checks, commit**

Run: `npm run typecheck && npm test && npm run build`
Expected: all pass.

```bash
git add src/domain
git commit -m "Add the rules for vakioviitteet and events"
```

---

### Task 4: Links and their targets

**Files:**
- Create: `src/domain/links.ts`
- Test: `src/domain/links.test.ts`

**Interfaces:**
- Consumes: Tasks 2–3; `Payment` from `payment.ts`.
- Produces:

```ts
export type LinkTarget = { readonly kind: 'event'; readonly eventId: string } | { readonly kind: 'reference'; readonly reference: string } | { readonly kind: 'none' };
export interface TargetOption { readonly value: string; readonly target: LinkTarget; readonly label: string }
export interface TargetGroup { readonly label: string; readonly options: readonly TargetOption[] }
export function targetKey(t: LinkTarget): string;                      // 'event:<id>' | 'reference:<ref>' | 'none'
export function targetOf(l: LinkItem): LinkTarget;
export function targetGroups(c: Catalogue, current: LinkTarget | null): TargetGroup[];
/** What the payment instruction needs. `typed` is used only without an event. */
export function targetFields(c: Catalogue, t: LinkTarget, typed: { name: string; due: string }): { event: string; due: string; reference: string };
export function saveLink<T extends Catalogue>(d: T, t: LinkTarget, p: Payment, now: number, newId: () => string): { readonly ok: true; readonly data: T; readonly existed: boolean } | { readonly ok: false; readonly error: string };
export function deleteLink<T extends Catalogue>(d: T, id: string): T;
export function restoreLink<T extends Catalogue>(d: T, l: LinkItem): T | null;   // null when its event or reference is gone
export interface LinkRow { readonly link: LinkItem; readonly name: string; readonly oldName: string; readonly start: string; readonly due: string; readonly reference: string; readonly status: EventStatus }
export function linkRows(c: Catalogue): LinkRow[];                     // newest first
```

- [ ] **Step 1: Write the failing tests**

```ts
it('lists open events by reference, newest first, and the choice without a reference last', () => {
  // groups: '1834 · Pikkujoulut' → ['Pikkujoulut 2027 · 1.11.2027–30.11.2027']; '1847 · Jäsenmaksut' → ['Ilman tapahtumaa'];
  // last group 'Muut' → ['Ilman vakioviitettä']. Checked e26 and archived references are absent.
});
it('shows the target of an opened link even when it is checked or archived', () => {
  // current = event e26 → its option ends ' (tarkistettu)'; current = archived reference → ' (arkistoitu)'
});
it('gives the same payment instruction as typing the same details', () => {
  // buildInstructions from targetFields(event) equals buildInstructions from the literal event, due and reference
});
it('the same link moves to the front and does not multiply', …);       // same target and url; existed: true; same id, new savedAt
it('without an event the name and due date must also match', …);       // two links that differ only by label stay two
it('an event link stores no name or due date of its own', …);          // label '', due ''
it('refuses a new direct link for a reference that has events', () => {
  // error 'Viitteellä on tapahtumia – valitse tapahtuma.'; saving an existing direct link again is allowed
});
it('deleting the last link keeps the event, its decisions and mapping', …);
it('undo brings the link back to its place', …);                       // linkRows equal before and after
it('undo does nothing when the event is gone', () => {
  const link = full.links.find((l) => l.eventId === 'e27')!;
  expect(restoreLink(deleteEvent(deleteLink(full, link.id), 'e27'), link)).toBeNull();
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run src/domain/links.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement, run all checks, commit**

`amountCents` is `Math.round(p.amount * 100)`. `url` is stored as built. `linkRows` sorts by `savedAt` descending and keeps the input order on ties.

Run: `npm run typecheck && npm test && npm run build`
Expected: all pass.

```bash
git add src/domain/links.ts src/domain/links.test.ts
git commit -m "Tie each payment link to an event, a vakioviite or neither"
```

---

### Task 5: Turning the old data into the new

**Files:**
- Create: `src/domain/legacy/migrate.ts`; copy `src/domain/saved-link.ts` and its test to `src/domain/legacy/` (the original goes away in Task 10)
- Test: `src/domain/legacy/migrate.test.ts`

**Interfaces:**
- Consumes: `normaliseSavedLink`, `parseState`, `parseSettings`, `validateSettings`, `groupEvents` (moved into `legacy/` in Task 10).
- Produces:

```ts
export const UNREADABLE: unique symbol;                                // the key exists, but its text is not JSON
/** Parsed values; undefined = the key does not exist. */
export interface LegacyRaw { readonly settings: unknown; readonly links: unknown; readonly taxman: unknown }
export interface MigrationReport { readonly refs: number; readonly events: number; readonly links: number;
  readonly skipped: number;                                            // every old row left out: links, decisions, mappings
  readonly skippedRefs: readonly string[];                             // their vakioviitteet, digits only, unique, in compareRefs order
  readonly skippedUnnamed: number;                                     // those of `skipped` that have no readable reference
  readonly settingsLost: boolean }
export function hasLegacy(raw: LegacyRaw): boolean;                    // any of the three exists
export function migrateLegacy(raw: LegacyRaw, newId: () => string): { data: AppData; report: MigrationReport };
export function migrationNotice(r: MigrationReport): string;           // migrate.ts
```

- [ ] **Step 1: Write the failing tests**

```ts
it('makes one event of the links that share a reference', () => {
  // three links on 1834: names Pikkujoulut ×2 and Pikkujoulu, dues 30.11. and '' and 1.12., starts 1.11. and 5.11.
  // → ref { 1834, 'Pikkujoulut', archived false }, event start 2026-11-01, due 2026-12-01, status unchecked,
  //   three event links with due ''; label is 'Pikkujoulu' on the one that differed and '' on the others
});
it('two years on one reference stay one event', …);
it('an event is checked only when all of its links were', …);
it('links with a reference but no due date go directly under the vakioviite', …);   // label = the link's own name
it('links without a reference stay without one', …);
it('moves decisions and mappings under the event', …);                 // keys are the new event id, order kept
it('leaves out decisions of references that no longer exist', …);      // skipped 0, as the app does today
it('names the vakioviite whose decisions and mapping lose their event', …);
  // 1847 has only undated links, two decisions and a mapping → skipped 3, skippedRefs ['1847'], skippedUnnamed 0
it('names the vakioviite of a damaged link, decision or mapping', …);
  // link { reference: '01834', url: 5 }, a good dated link on 1847 and decisions { '1847': [{ type: 'nope' }] } → skipped 2, skippedRefs ['1834', '1847']
it('names a vakioviite once, in number order', …);
it('only counts a row whose reference cannot be read', () => {
  // links [null, 7, { url: 5, reference: 'Testi Asiakas' }, { url: 5, reference: '1'.repeat(21) }] → skipped 4, skippedRefs [], skippedUnnamed 4
});
it('keeps the url exactly', …);                                        // also 'https://qr.mobilepay.fi/box/?…&comment=01834'
it('names decisions that lose their event because the links are unreadable', …);   // links UNREADABLE, one decision on 1834 → skipped 2, skippedRefs ['1834'], skippedUnnamed 1
it('gives a new id to links that share one', …);                       // ids unique, no link lost
it('survives odd numbers', () => {
  // savedAt 1.5 → 1; amount 12.34 → 1234; amount 1e300 → skipped and its reference named, the other links kept
});
it.each([UNREADABLE, 'text', { a: 1 }])('an unreadable link list is counted, not hidden', (links) => {
  expect(migrateLegacy({ settings: undefined, links, taxman: undefined }, newId).report).toMatchObject({ skipped: 1, skippedUnnamed: 1 });
});
it('unreadable decisions are counted as one', …);                      // taxman UNREADABLE or an unknown version → skipped 1, unnamed 1
it('unusable settings are told and the links still move', …);          // settings null, settingsLost true, skipped 0
it('missing settings are not lost settings', …);                       // settings undefined → settingsLost false
describe('migrationNotice', () => {
  const clean = { refs: 2, events: 1, links: 3, skipped: 0, skippedRefs: [], skippedUnnamed: 0, settingsLost: false };
  const moved = 'Tiedot siirrettiin: 2 vakioviitettä, 1 tapahtumaa ja 3 linkkiä. Tarkista ne Vakioviitteissä.';
  it.each([
    [clean, moved],
    [{ ...clean, skipped: 3, skippedRefs: ['1834', '1847'] }, `${moved} 3 vanhaa tietoa ei voitu siirtää. Tarkista vakioviitteet: 1834, 1847.`],
    [{ ...clean, skipped: 3, skippedRefs: ['1834'], skippedUnnamed: 1 }, `${moved} 3 vanhaa tietoa ei voitu siirtää. Tarkista vakioviitteet: 1834. Vakioviite ei selviä tiedoista: 1 kpl.`],
    [{ ...clean, skipped: 2, skippedUnnamed: 2 }, `${moved} 2 vanhaa tietoa ei voitu siirtää. Vakioviite ei selviä tiedoista: 2 kpl.`],
    [{ ...clean, settingsLost: true }, `${moved} Vanhoja asetuksia ei voitu lukea. Anna ne uudelleen.`],
  ])('%j', (r, text) => expect(migrationNotice(r)).toBe(text));
  it('never has text from the old rows', …);                           // names in event, note, registrantId and in a damaged reference: absent from JSON.stringify(report) and the notice
});
it('hasLegacy is false only when all three are missing', …);
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run src/domain/legacy`
Expected: FAIL, `migrate` not found.

- [ ] **Step 3: Implement, run all checks, commit**

Name, start, due and status come from `groupEvents`, so they match what the treasurer sees today. A row that `normaliseSavedLink` rejects, or whose cents are not a safe integer, is skipped. `parseState` drops damaged decisions and mappings silently, so compare its result with the raw object: every dropped entry is skipped under its key.

A skipped row's reference is `normaliseRef` of its `reference` (or of the key in `mph-taxman-v1`), and it is named only when 1–20 digits are left; anything else is unnamed. Decisions and mappings of a reference that no old link has, damaged links included, stay uncounted, because today's app removes them too. But when the link list or any link row is unnamed, that cannot be known, so they are skipped under their own keys.

Run: `npm run typecheck && npm test && npm run build`
Expected: all pass.

```bash
git add src/domain/legacy
git commit -m "Turn the old saved links and decisions into vakioviitteet and events"
```

---

### Task 6: The store and the write queue

**Files:**
- Create: `src/services/queue.ts`, `src/services/store.ts`
- Test: `src/services/queue.test.ts`, `src/services/store.test.ts`

**Interfaces:**
- Consumes: `Statement`, `diffStatements`, `AppData`.
- Produces:

```ts
export type SaveStatus = 'saved' | 'saving' | 'failed';
export interface WriteQueue { add(batch: readonly Statement[]): void; retry(): void; readonly status: SaveStatus; onStatus(fn: (s: SaveStatus) => void): void; idle(): Promise<void> }
export function createQueue(write: (batch: readonly Statement[]) => Promise<void>): WriteQueue;
export interface AppStore { readonly data: AppData; update(next: AppData): void; onChange(fn: () => void): void; readonly saves: WriteQueue }
export function createStore(data: AppData, write: (batch: readonly Statement[]) => Promise<void>): AppStore;
```

- [ ] **Step 1: Write the failing tests**

```ts
it('writes in order, one batch at a time', …);                         // the second write starts after the first resolves
it('a failed write stays first and nothing overtakes it', async () => {
  // write fails for A; add(B) tries A again first; when writing works again, the order is A, B and the status 'saved'
});
it('retry writes everything that waited', …);
it('memory changes at once even when writing fails', …);               // store.data === next, saves.status 'failed'
it('one update is one batch', async () => {
  // checked status, cleared decisions and a used payment in one update → write called once
});
it('after a failure and a retry the database equals memory', async () => {
  // openNodeDb with a write that fails twice; three updates; retry → loadAll(db) equals store.data
});
it('an update without changes writes nothing', …);
```

- [ ] **Step 2: Run them, implement, run all checks, commit**

Run: `npx vitest run src/services/queue.test.ts src/services/store.test.ts` → FAIL, modules not found. Then implement: `add` and `retry` both start from the head of the queue, and a batch is removed only after its write resolves.

Run: `npm run typecheck && npm test && npm run build`
Expected: all pass.

```bash
git add src/services
git commit -m "Keep the data in memory and write changes in order"
```

---

### Task 7: Startup states and running the migration

The task where a mistake loses data. Every row of the design's startup table and every interruption point has a test.

**Files:**
- Create: `src/services/legacy.ts`, `src/services/startup.ts`, `src/services/db/tauri.ts`, `src/services/preview.ts`
- Modify: `src/config.ts` (add `STORAGE_KEYS.database: 'mph-database-v1'`)
- Test: `src/services/startup.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 2, 5, 6.
- Produces:

```ts
// services/legacy.ts: throws when localStorage itself cannot be read, so "no old data" is never a guess
export interface LegacyStorage { read(): LegacyRaw; hasMarker(): boolean; setMarker(): void; removeTaxman(): void }
export function browserLegacy(storage: Storage): LegacyStorage;
// services/db/tauri.ts
export type OpenResult = { ok: true; db: Db; path: string } | { ok: false; kind: 'missing' | 'locked' | 'failed'; path: string; detail: string };
export function openTauriDb(create: boolean): Promise<OpenResult>;
// services/startup.ts
export type StartChoice = 'normal' | 'restore' | 'fresh';
export interface StartFailure { readonly kind: 'failed' | 'locked' | 'newer' | 'missing' | 'migration'; readonly path: string; readonly detail: string; readonly canRestore: boolean }
export type StartResult = { readonly ok: true; readonly store: AppStore; readonly report: MigrationReport | null; reportShown(): void /* acknowledged */ } | { readonly ok: false; readonly failure: StartFailure };
export interface StartDeps { open(create: boolean): Promise<OpenResult>; readonly legacy: LegacyStorage; newId(): string }
export function start(deps: StartDeps, choice?: StartChoice): Promise<StartResult>;
// services/preview.ts
export function startPreview(session: Storage): StartResult;
```

`meta` keys: `migration` = `pending` | `done`; `cleanup` = `pending` | `done`; `report` = JSON until it has been shown.

- [ ] **Step 1: Write the failing tests**

The harness uses a temporary database file through `openNodeDb(path)`, so "close and start again" is real, and a fake `LegacyStorage` over a `Map` that can be told to throw at a given call. `failAt(n)` makes the n-th `batch` reject.

```ts
describe('startup states', () => {
  it('new database, old data: migrates, then writes the marker and removes the names', async () => {
    const r = await start(deps);
    expect(r).toMatchObject({ ok: true, report: { refs: 1, events: 1, links: 3, skipped: 0, skippedRefs: [] } });
    expect(legacy.has('mph-taxman-v1')).toBe(false);
    expect(legacy.has('mph-settings-v1') && legacy.has('mph-saved-links-v1')).toBe(true);
    expect(legacy.has('mph-database-v1')).toBe(true);
  });
  it('new database, no old data: first launch, marked done, marker written', …);     // settings null, report null
  it('marker but no file: fails with kind missing and does not create the file', …);
  it.each(['0-byte file', 'schema but migration pending'])('marker and %s: missing, not a first launch', …);
  it('finished database: loads it and ignores the old data', …);
  it('finished database without a marker (copied from another computer): writes the marker and leaves that computer\'s old data alone', …);
  it('locked: kind locked, nothing read or written', …);
  it('newer schema: kind newer, and the file is not changed', …);                    // user_version 99 before and after
  it('not a database: kind failed with the path and the reason', …);
  it('settings that cannot be read: kind failed, never an empty app', …);
  it('localStorage cannot be read: kind failed, and the database is not marked done', …);
});

describe('interrupted migration', () => {
  // Each case: stop there, then start again normally. The second start must give the same data as an uninterrupted one.
  it.each([
    'creating the schema', 'writing the rows', 'reading the counts back', 'marking it done',
    'writing the marker', 'removing the old decisions', 'marking the cleanup done',
  ])('continues after stopping at: %s', async (point) => {
    await stopAt(point);
    if (beforeDone(point)) expect(legacy.has('mph-taxman-v1')).toBe(true);           // old data untouched until done
    const again = await start(deps);
    expect(stripIds(dataOf(again))).toEqual(stripIds(expected));
    expect(legacy.has('mph-taxman-v1')).toBe(false);
  });
  it('counts that differ after writing: kind migration, old data untouched, next start tries again', …);
  it('a half-written database is emptied before the next try', …);                   // no doubled rows
  it('the report, with the names of the skipped vakioviitteet, is given on every start until it is acknowledged', …);
});

describe('choices after a missing database', () => {
  it('canRestore is true only when old settings or links exist', …);
  it('restore: migrates settings and links; there are no decisions', …);
  it('fresh: starts empty although old settings exist, and keeps the old copy', …);
  it('interrupted fresh start: still missing on the next start, with the same choices', …);
  it.each(['restore', 'fresh'] as const)('%s never touches a finished database', …); // file came back → its data is loaded
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run src/services/startup.test.ts`
Expected: FAIL, `startup` not found.

- [ ] **Step 3: Implement `start` in this order**

1. `marker = legacy.hasMarker()`; `open(create)`, where `create = !marker || choice !== 'normal'`. A failure is passed on with its kind.
2. `userVersion > SCHEMA_VERSION` → `newer`. Nothing has been written yet.
3. `marker`, choice `normal` and version 0 → `missing`, before the schema is created.
4. `upgradeSchema`. If `migration` is `done`: `loadAll`, then step 8. The choice is ignored.
5. `marker` and choice `normal` → `missing`.
6. `raw = legacy.read()`. With old data and a choice other than `fresh`, `migrateLegacy`; otherwise `emptyData()`. Without old data, and unless the choice is `fresh`, an unfinished database that has any rows keeps them, as they may be the last copy: `loadAll` (a row that cannot be read → `failed`), then straight to the second batch of step 7 with `cleanup = pending`.
7. One batch: `clearStatements()`, the rows, `migration = pending`, and `report` when something was migrated (it is given only from `done` on). Read back with `loadAll` and compare the count of every collection, decisions included, and the settings JSON; a difference → `migration`. Then one batch: `migration = done` and `cleanup`. `cleanup` is `pending` only when old data was moved, otherwise `done`: decisions that this database never moved are not removed.
8. If `cleanup` is `pending`: `setMarker()`, `removeTaxman()`, `cleanup = done`. The marker comes first: with the decisions gone and no marker, a lost file would look like a first launch. If it cannot be written, nothing is removed. Otherwise only write a missing marker. An error here is swallowed; the next start continues.

Any other exception → `failed` before the row batch, `migration` from it on until `done`. `detail` is the error's message; it never contains row values. `reportShown` deletes `report`.

- [ ] **Step 4: Implement the browser preview**

`startPreview` keeps `AppData` as JSON in `sessionStorage` under `kirstunvartija-preview`, starts empty when it cannot be read, and never touches the old `localStorage` data.

- [ ] **Step 5: Run all checks and commit**

Run: `npm run typecheck && npm test && npm run build`
Expected: all pass.

```bash
git add src/services src/config.ts
git commit -m "Open the database safely and move the old data until it is verified"
```

---

### Task 8: Maksuvalvonta by event id

A change of keys only. The app still runs on the old storage and looks the same.

**Files:**
- Modify: `src/domain/taxman/{events,store,match,index,fixtures}.ts`, `src/ui/taxman/{view,results,mapping}.ts`
- Test: the existing `src/domain/taxman/*.test.ts`

**Interfaces:**
- Produces: `TaxEvent` gains `readonly id: string` (for now `groupEvents` sets it to the reference). `Suggestion.crossFrom`, `TaxmanInput.registrations`, `MatchInput.decisions`, `TaxmanState.decisions` and `TaxmanState.mappings` are keyed by event id. `DecisionConflict` is `{ paymentId; eventIds; winner }`. `ResultHandlers` take event ids. The fixture is `taxEvent(p)` with `id: p.id ?? p.reference ?? '1834'`, so existing expectations hold.

- [ ] **Step 1: Write the failing test** in `match.test.ts`

```ts
it('finds decisions by event id, not by reference', () => {
  const event = taxEvent({ id: 'e1' });
  const p = payment({ id: 'mp:sale:1', payerName: 'Testi Asiakas', texts: ['1834'] });
  const d: Decision = { type: 'assign', paymentId: p.id, registrantId: 'matti' };
  const of = (key: string) => matchEvents({ ...input([matti], [p], { event }), decisions: { [key]: [d] } }).events[0]!;
  expect(auto(of('e1'), 'matti')).toEqual([[p.id, 'decision']]);
  expect(auto(of('1834'), 'matti')).toEqual([]);
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `npx vitest run src/domain/taxman/match.test.ts`
Expected: FAIL, the decision under `e1` is not found.

- [ ] **Step 3: Change the keys**

In `match.ts` the reference is still used to find payments (`byRef`, `carriesRef`); everything else uses `event.id`. In the UI, `dataset.ref`, `selected`, `registrations`, `collectionMode`, focus targets and the select values use the id; visible texts still use `reference`. Rename parameters called `ref` that now hold an id.

- [ ] **Step 4: Run all checks and commit**

Run: `npm run typecheck && npm test && npm run build`
Expected: all pass. In the existing tests only the property name `refs` → `eventIds` changes.

```bash
git add src/domain/taxman src/ui/taxman
git commit -m "Key Maksuvalvonta's decisions, mappings and files by event id"
```

---

### Task 9: Several events on one reference

**Files:**
- Create: `src/domain/taxman/own-event.ts`, `src/domain/taxman/lifecycle.ts`
- Modify: `src/domain/taxman/match.ts`, `index.ts`, `src/ui/taxman/view.ts` (new inputs), `docs/kayttoohje.md`, `src/docs.test.ts`
- Test: `src/domain/taxman/own-event.test.ts`, `same-reference.test.ts`, `lifecycle.test.ts`, `index.test.ts`

**Interfaces:**
- Consumes: `EventItem`, `compareEvents`, `eventTitle` (Task 3), `AppData`, `UsedPayment` (Task 2).
- Produces:

```ts
export function ownEvent(reference: string, date: string, all: readonly EventItem[]): EventItem | null;
// MatchInput and TaxmanInput gain (TaxmanInput.links goes away):
//   allEvents: readonly EventItem[]; directRefs: ReadonlySet<string>; used: readonly UsedPayment[]; knownRefs: ReadonlySet<string>
// MatchResult gains:
//   ownEvents: ReadonlyMap<string, string | null>;   payment id → its own event; null with no reference, several, or no event
//   used: { readonly count: number; readonly eventIds: readonly string[] };
export function markChecked(d: AppData, eventId: string, ownEvents: ReadonlyMap<string, string | null>): AppData;
export function reopenEvent(d: AppData, eventId: string): AppData;
```

Until Task 10 the old view passes `allEvents: events`, `directRefs: new Set()`, `used: []` and `knownReferences(links)`.

- [ ] **Step 1: Write the failing tests**

`e26` runs 1.11.–30.11.2026 and `e27` 1.11.–30.11.2027, both 1834 Pikkujoulut. `both(p, { e26Status, selected, directRefs, used, decisions })` runs `matchEvents` with Matti Meikäläinen registered in the selected events and `today` 2027-12-17.

```ts
describe('ownEvent', () => {
  it.each([
    ['2026-11-01', 'e26'], ['2027-10-31', 'e26'], ['2027-11-01', 'e27'], ['2026-01-01', 'e26'], // before the first start: the first event
  ])('a payment on %s belongs to %s', …);
  it('an event without a start is the first', …);
  it('is null for a reference without events', …);
});

describe('rule 1: automatic only when nothing else could claim the payment', () => {
  it('the earlier event is checked: automatic', …);
  it('the earlier event is open: a suggestion that names it with its dates', () => {
    const [s] = both(paid('2027-11-05'), { e26Status: 'unchecked', selected: ['e27'] }).events[0]!.suggestions;
    expect(s!.reason).toBe('Samalla viitteellä on avoin tapahtuma Pikkujoulut (1.11.2026–30.11.2026) – tarkista, kumpaan maksu kuuluu.');
  });
  it('a later open event does not matter', …);                         // paid 2026-11-05, e27 open → automatic to e26
  it('direct links on the reference: always a suggestion', …);         // 'Viitteellä on myös linkkejä ilman tapahtumaa – tarkista, mistä maksu on.'
  it('two open earlier events: names the latest of them', …);
});

describe('rule 2: the name fits only the other selected year', () => {
  it('suggests it there', …);                                          // reason 'Maksu tuli tapahtuman Pikkujoulut (1.11.2027–30.11.2027) aikana.'
  it('a weak match is not enough', …);                                 // stays in its own event's unregistered list
  it('another reference keeps the old reason', …);                     // 'Maksussa on tapahtuman … viite.'
});

describe('rule 3: its own event is not selected', () => {
  it('a weak match among the earlier event\'s unpaid is suggested', …);
  it('someone who has already paid is not suggested', …);
  it('no match: counted in otherEventPayments, both channels', …);
  it('a later selected event gets nothing', …);
});

it('received money is counted once, in the payment\'s own event', …);  // both selected: receivedCents sums to one payment
it('a decision moves the money to the chosen event, as MobilePay with a reference', …);
it('a payment with two references is listed only in its own year of each', …);
it('the earlier event wins between two decisions, whatever the input order', …);

describe('used payments', () => {
  it('Matti pays the 2026 ticket in November 2027', () => {
    const p = paid('2027-11-05');
    const before = both(p, { e26Status: 'unchecked', selected: ['e26'], decisions: { e26: [assign(p, 'matti')] } });
    const done = markChecked(dataWith({ e26: [assign(p, 'matti')] }), 'e26', before.ownEvents);
    expect(done.used).toEqual([{ paymentId: p.id, eventId: 'e26' }]);
    expect(done.taxman.decisions).toEqual({});
    const later = both(p, { e26Status: 'checked', selected: ['e27'], used: done.used });
    expect(later.events[0]!.registrants[0]!.status).toBe('unpaid');
    expect(later.events[0]!.suggestions).toEqual([]);
    expect(later.used).toEqual({ count: 1, eventIds: ['e26'] });
    expect(reopenEvent(done, 'e26')).toMatchObject({ used: [] });
  });
  it('a payment of the event\'s own is not remembered', …);
  it('a payment without a reference, with two references or absent from the files is remembered', …);
  it('a resolved payment is remembered, a rejected one and a resolved registrant are not', …);
  it('a payment also decided in another event is not remembered', …);
  it('stores nothing but the two ids', …);                             // Object.keys of every used row
  it('a decision still wins over a used payment', …);
});
```

`index.test.ts`: `N maksua kuuluu tapahtumiin tai vakioviitteisiin, joita ei valittu.` and `N maksua on jo käytetty tarkistetuissa tapahtumissa: <nimet>.`, where names are `eventTitle`s.

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run src/domain/taxman`
Expected: FAIL in the new files and the changed notice.

- [ ] **Step 3: Implement the matching**

- `applyDecisions` first, then payments in `used` leave the run and are counted, then the rest as today. Events are visited in `compareEvents` order.
- Each known reference of a payment gives its `ownEvent`; a payment is "selected" when an own event is. Use the own event where `byRef.get(ref)` is used today.
- Rule 1: in `assign`, a pick that would be automatic becomes a suggestion with the gate's reason. The open-event reason comes before the direct-link reason. A non-automatic pick without a reason of its own gets the gate's reason too; ties keep `Kaksi yhtä hyvää vaihtoehtoa.`
- Rule 2: `crossTargets` already finds the target; only the reason depends on whether the references are the same.
- Rule 3 runs after stage 1, before stage 2, over every selected, ready event that started earlier on the same reference, with the logic of `suggestWithoutRef`.
- Channels: "MobilePay viitteellä" means the payment carries the event's reference, whichever year it belongs to.
- `markChecked`: status, `clearDecisions` and the used ids in one `AppData`, so they are one transaction.

- [ ] **Step 4: Run all checks and commit**

Run: `npm run typecheck && npm test && npm run build`
Expected: all pass. **No expectation in the existing `match.test.ts` changes**; its helper only fills in the new inputs (events for 2045 and 2046 with id = reference).

```bash
git add src/domain/taxman src/ui/taxman docs/kayttoohje.md src/docs.test.ts
git commit -m "Keep payments of two events on the same vakioviite apart"
```

---

### Task 10: Switch the app to the database

From this commit on the app reads and writes only through the store.

**Files:**
- Create: `src/app.ts`, `src/ui/start-view.ts`, `src/ui/save-notice.ts`, `src/ui/event-dialog.ts`
- Modify: `src/main.ts`, `index.html`, `src/services/storage.ts`, `src/ui/{payment-form,saved-list,summary,settings-view}.ts`, `src/ui/taxman/{view,results}.ts`, `src/domain/taxman/events.ts`, `src/styles/components.css`, `docs/kayttoohje.md`, `src/docs.test.ts`
- Move: `groupEvents` → `src/domain/legacy/group.ts` with its tests, returning its own type `LegacyEvent` (`reference`, `name`, `start`, `due`, `status`, `linkIds`); its prices, block reasons and warnings go away. Delete `src/domain/saved-link.ts` and its test (the copy in `legacy/` stays); `checkStart` moves to `catalogue.ts`
- Test: `src/ui/start-view.test.ts`, `src/domain/taxman/events.test.ts`

**Interfaces:**
- Consumes: everything above.
- Produces:

```ts
export function runApp(store: AppStore, start: { report: MigrationReport | null; reportShown(): void }): void;   // app.ts
export interface FailureText { readonly title: string; readonly text: string; readonly actions: readonly { readonly label: string; readonly choice: StartChoice }[] }
export function describeFailure(f: StartFailure): FailureText;                                                    // start-view.ts
export function buildEvents(c: Catalogue, today: string): TaxEvent[];                                             // taxman/events.ts; TaxEvent loses warnings and linkIds, gains label
export function createEventDialog(store: AppStore): { open(o: { eventId?: string; reference?: string; onSaved?(eventId: string): void }): void };
```

- [ ] **Step 1: Write the failing tests**

`describeFailure` titles, exactly:

| kind | title | actions |
|---|---|---|
| `failed` | `Tietokantaa ei voitu avata.` | Yritä uudelleen |
| `locked` | `Sovellus on jo auki toisessa ikkunassa.` | Yritä uudelleen |
| `newer` | `Tiedot on tallennettu uudemmalla versiolla. Päivitä sovellus.` | Yritä uudelleen |
| `migration` | `Vanhoja tietoja ei voitu siirtää. Ne ovat tallella. Yritä uudelleen.` | Yritä uudelleen |
| `missing` | `Tietokantaa ei löydy, vaikka se on ollut tällä koneella.` | Yritä uudelleen; Palauta vanhat asetukset ja linkit (only with `canRestore`); Aloita alusta |

`text` always contains `path`, and `detail` when there is one. `buildEvents`: prices, sales points and `linkUrl` from the event's links as before; the three block reasons `Ei eräpäivää – lisää eräpäivä Vakioviitteissä.`, `Ei maksulinkkejä – tee tapahtumalle linkki, jotta hinta tiedetään.`, `Eräpäivä ei ole vielä mennyt.` in the plan's order; two events on one reference stay two; order by due, then `compareEvents`.

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run src/ui/start-view.test.ts src/domain/taxman/events.test.ts`
Expected: FAIL, functions not found.

- [ ] **Step 3: Boot**

`main.ts`: styles and theme, then `isDesktop ? start(deps, choice) : startPreview(sessionStorage)`. Success → `runApp`; failure → the start view, whose buttons call `start` again. In `index.html` `menu-view` starts `hidden`, so neither the menu nor the first-launch form can flash before the answer; add `<main id="start-view" hidden>`, and `#save-notice` (`role="alert"`) and `#preview-notice` above the views. Move the rest of `main.ts` to `app.ts`. `storage.ts` keeps only the theme mode. Nothing else may read the old keys: `git grep -n "STORAGE_KEYS\." -- src ':!*.test.ts'` shows only `storage.ts`, `legacy.ts`.

- Write failure: `Muutoksia ei voitu tallentaa. Älä sulje sovellusta, ennen kuin tallennus onnistuu.` with **Yritä uudelleen**; shown while `saves.status === 'failed'`.
- Browser: `Esikatselu – tietoja ei tallenneta.`
- After a migration, `#migration-notice` (`role="status"`) above the views shows `migrationNotice(report)` until **Selvä** is pressed, which calls `reportShown()`. Not a toast: the skipped vakioviitteet are told nowhere else. The guide explains each sentence and what to check for a named vakioviite (its links, dates and unfinished payments in Maksuvalvonta), and `MESSAGES` gets `Tiedot siirrettiin`, `vanhaa tietoa ei voitu siirtää`, `Vakioviite ei selviä tiedoista` and `Vanhoja asetuksia ei voitu lukea`.

- [ ] **Step 4: Maksulinkit**

The four fields Tapahtuma, Eräpäivä, Maksuohjeen aloituspäivä and Vakioviite become **Maksun kohde**: a native `select` with `optgroup`s from `targetGroups`, first option `Valitse maksun kohde…` (no link until chosen), and **+ Uusi**. With an event, one line shows `Viite 1834 · 1.11.2027–30.11.2027`. Without an event, the name (filled with the vakioviite's name) and an optional due date are shown. `read()` still returns a `PaymentDraft`, filled through `targetFields`, so `validateDraft` and the templates do not change. The reference error element moves under the select.

`event-dialog.ts` is a native `<dialog>`: vakioviite (a `select` of unarchived ones, or `Uusi vakioviite…` with number and name), event name, start (today), due, and `Liitä viitteen N linkkiä tähän tapahtumaan` (off; shown only for the first event of a reference with direct links). A new vakioviite and its event are one `store.update`. Saving selects the event and keeps the sales point, amount and lock.

The saved list renders `linkRows`, with `oldName` small under the name. "Kumoa" uses `restoreLink`; on null: `Linkkiä ei voi palauttaa, koska sen tapahtuma on poistettu.`

- [ ] **Step 5: Maksuvalvonta**

`deps` becomes `{ store, saveTemplate }`. Events come from `buildEvents`; `label` replaces every `name (viite …)`. Remove `pruneState`, the ungrouped rows, the warnings, and the toasts about storing in the browser (the save notice replaces them). Empty list: `Ei tarkistamattomia tapahtumia. Lisää tapahtuma Vakioviitteissä.`

- Each unchecked event has **Sulje tarkistamatta**: `Suljetaanko <tapahtuma> tarkistamatta? Tapahtuma merkitään tarkistetuksi, ja sen tallennetut päätökset (N kpl) poistetaan.` → `markChecked` with an empty map.
- **Merkitse tarkistetuksi** passes the run's `ownEvents`.
- **Avaa uudelleen** asks only when the event has used payments: `Avataanko <tapahtuma> uudelleen? N muualta liitettyä maksua on taas muiden tapahtumien käytettävissä.`
- The conflict texts use event titles also for events that are not selected.

- [ ] **Step 6: Run all checks**

Run: `npm run typecheck && npm test && npm run build`
Expected: all pass.

- [ ] **Step 7: Check it in the browser and in the development app**

Browser (`npm run dev`), at 1280 px and 400 px: first launch, a new vakioviite and event from Maksulinkit, two prices, reopening a saved link, delete and Kumoa, Sulje tarkistamatta, Avaa uudelleen, reload keeps the data.
`npm run desktop:dev`: data is still there after a restart; a second copy says the app is already open; moving `kirstunvartija-dev.db` away gives the missing-database screen, and putting it back plus Yritä uudelleen brings everything back. Move only the `-dev` file.

- [ ] **Step 8: Commit**

```bash
git add -A src index.html docs/kayttoohje.md
git commit -m "Store everything in the database and pick a link's event from a list"
```

---

### Task 11: The Vakioviitteet page

**Files:**
- Create: `src/ui/references/view.ts`
- Modify: `src/routing.ts`, `src/app.ts`, `index.html` (menu card, `<main id="references-view">`), `src/styles/components.css`, `docs/kayttoohje.md`, `src/docs.test.ts`
- Test: `src/routing.test.ts`, `src/docs.test.ts`

**Interfaces:**
- Consumes: `saveRef`, `deleteRef`, `setArchived`, `deleteEvent`, `deletionCounts`, `createEventDialog`.
- Produces: route `#/viitteet` → `{ view: 'references' }`; `createReferencesView(store, { dialog, onMakeLink(eventId: string): void }): { open(): void }`.

- [ ] **Step 1: Write the failing tests**

`expect(parseRoute('#/viitteet')).toEqual({ view: 'references' })`; the Ohje targets in `docs.test.ts` become `['maksulinkit', 'vakioviitteet', 'kirjanpito', 'maksuvalvonta']` in page order; add the Task 3 message fragments to `MESSAGES`.

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run src/routing.test.ts src/docs.test.ts`
Expected: FAIL on the route, the guide section and the messages.

- [ ] **Step 3: Build the page** as drawn in the design, section 2

References in number order, events newest first with span, link count and `Avoin`/`Tarkistettu` (read-only). Event row: **Muokkaa**, **Poista**, **Tee maksulinkki** (opens `#/linkit` with the event selected). Reference row: **Muokkaa** (number, name, **Arkistoi**/**Palauta**, **Poista**) and **+ Uusi tapahtuma**. `Arkistoidut (N)` is a closed `<details>`. A reference without events shows `Ei tapahtumia · N linkkiä`. Empty page: `Ei vakioviitteitä. Lisää kirjanpito-ohjelman antama vakioviite, niin voit käyttää sitä maksulinkeissä.`

Deleting an event asks: `Poistetaanko <tapahtuma>? Samalla poistetaan N linkkiä, N päätöstä ja N käytetyn maksun tunnistetta sekä ilmoittautumisten mäppäys. Tätä ei voi perua.`

- [ ] **Step 4: Write the guide section `## Vakioviitteet`** between Maksulinkit and Kirjanpito: what a vakioviite and an event are, adding, using the same vakioviite next year, archiving, deleting. Add every new message to `### Vakioviitteiden viestit`.

- [ ] **Step 5: Run all checks, look at the page at 1280 px and 400 px in light and dark, commit**

Run: `npm run typecheck && npm test && npm run build`
Expected: all pass.

```bash
git add -A src index.html docs/kayttoohje.md
git commit -m "Add a page for vakioviitteet and their events"
```

---

### Task 12: The transfer file

**Files:**
- Create: `src/domain/transfer.ts`
- Modify: `src/domain/settings.ts` (`toSettingsFile`), `src/ui/settings-view.ts`, `src/app.ts`, `index.html`, `.gitignore`, `docs/kayttoohje.md`, `src/docs.test.ts`
- Test: `src/domain/transfer.test.ts`, `src/domain/settings.test.ts`

**Interfaces:**
- Produces:

```ts
export function toSettingsFile(s: Settings, c: Catalogue): object;     // version 4: version 3 plus standardRefs, events, links
export function parseCatalogue(file: unknown): { readonly catalogue: Catalogue; readonly invalid: number } | null;   // null for versions 1–3
export interface MergeReport { readonly refs: number; readonly events: number; readonly links: number; readonly existing: number }
export function mergeCatalogue<T extends Catalogue>(d: T, file: Catalogue): { readonly data: T; readonly report: MergeReport };
// SettingsViewOptions.onSave(settings: Settings, imported: { catalogue: Catalogue; invalid: number } | null): void
```

- [ ] **Step 1: Write the failing tests**

```ts
it('export and import give the same vakioviitteet, events and links', …);         // into emptyData(), ids kept
it('the file has nothing from Maksuvalvonta except its settings', () => {
  const text = JSON.stringify(toSettingsFile(settings, full));
  for (const s of ['decisions', 'mappings', 'used', 'mp:sale:', 'testi.asiakas@example.com']) expect(text).not.toContain(s);
});
it('importing the same file twice adds nothing', …);                               // report 0/0/0, existing = all rows; data unchanged
it('what is already here is never changed', …);                                    // other name, archived, status and dates in the file → the old ones stay
it('the same event with another id takes the file\'s new links', () => {
  // same reference and start, id 'x' in the file → no new event; its new link has the existing event's id
});
it('the same link in the same target is not added again under another id', …);
it('direct links are kept even when the reference has events here', …);
it.each([
  ['a link to another website', { url: 'https://example.com/?phone=12345&amount=15' }],
  ['a link that only looks like MobilePay', { url: 'https://mobilepay.fi.example.com/' }],
  ['a link whose event is not in the file', { eventId: 'gone' }],
  ['a link with a fractional amount', { amountCents: 10.5 }],
])('leaves out and counts %s', …);
it('leaves out and counts an event with an impossible date, no name or an unknown reference', …);
it('accepts the older address https://qr.mobilepay.fi/', …);
it.each([1, 2, 3])('a version %i file has only settings', …);                      // parseCatalogue null, parseSettings works
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run src/domain/transfer.test.ts src/domain/settings.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the domain part**

Links are accepted only over `https:` with host `mobilepay.fi` or a subdomain of it, checked with `new URL`. A reference needs 1–20 digits after normalising; the check digit is not required, because migrated references may lack a valid one. Merge order: references, events (building a map from file id to existing id), links through that map.

- [ ] **Step 4: Change the settings page**

Buttons **Vie tiedot** and **Tuo tiedot** (four texts in `index.html`); file name `kirstunvartija-tiedot-<yhdistys>.json`; note beside them: `Tiedostossa ovat asetukset, vakioviitteet, tapahtumat ja maksulinkit sekä niille kirjoitetut nimet. Maksuvalvonnan päätökset eivät ole mukana.` Import fills the form and keeps the parsed catalogue; `open()` forgets it, so leaving without saving imports nothing. Saving is one `store.update` with the settings and the merged catalogue, then `Lisättiin N vakioviitettä, N tapahtumaa ja N linkkiä. N oli jo olemassa.` plus, when needed, ` N virheellistä riviä jätettiin pois.` Texts that say "tähän selaimeen" become "tälle koneelle". `.gitignore`: add `kirstunvartija-tiedot-*.json`, keep the two old patterns.

- [ ] **Step 5: Run all checks, export and import once in the browser, commit**

Run: `npm run typecheck && npm test && npm run build && git check-ignore kirstunvartija-tiedot-x.json`
Expected: all pass, and the last command prints the file name.

```bash
git add -A src index.html .gitignore docs/kayttoohje.md
git commit -m "Move vakioviitteet, events and links to the next treasurer in one file"
```

---

### Task 13: Guide, wiki and screenshots

**Files:**
- Modify: `docs/kayttoohje.md`, `docs/wiki/{Architecture,Payment-Tracking,Settings,Testing,Development,Build-and-Release,Glossary,Home}.md`, `README.md`, `scripts/help-fixtures.ts`, `public/ohje/*.png`, `index.html` (menu card texts if needed)
- Test: `src/docs.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
it('tells where the database is on every system and that it can contain names', () => {
  const s = sections(guide).find((x) => x.title === 'Tietosuoja')!.body;
  for (const p of ['%LOCALAPPDATA%\\io.github.jerealeksanteri.mobilepay-helper', '~/Library/Application Support/io.github.jerealeksanteri.mobilepay-helper', '~/.local/share/io.github.jerealeksanteri.mobilepay-helper', 'kirstunvartija.db']) expect(s).toContain(p);
  expect(guide).not.toMatch(/[Ss]elainversio/);
});
```

Run: `npx vitest run src/docs.test.ts`
Expected: FAIL.

- [ ] **Step 2: Update the guide**

- *Maksulinkit*: Maksun kohde instead of the four fields; when to choose "ilman tapahtumaa".
- *Maksuvalvonta*: "Tapahtuma on vakioviite" becomes "Tapahtumat tulevat Vakioviitteistä" (fix links to the old anchor); the same reference in several years and its three suggestion reasons; Sulje tarkistamatta; used payments; what reopening does. Remove the sentence that a reference is never used again.
- *Asetusten vienti ja tuonti*: the new buttons, what is in the file and what is not.
- *Tietosuoja*: the database, its location, that unfinished decisions contain names, used payment ids without names, that old settings and links stay in the old place as a copy. A full backup is a copy of the database file made while the app is closed.
- *Vianmääritys*: each start-up error and what to do; "Tallennetut linkit tai asetukset katosivat" and "Maksuvalvonnan päätökset katosivat" rewritten. The browser version is no longer mentioned.

- [ ] **Step 3: Update the wiki and the README**

Architecture (store, bridge, startup, file tree, route), Payment-Tracking (events, own event, the three rules, used payments, lifecycle, storage table), Settings (file version 4, storage keys as migration source), Testing (new test files, `node:sqlite`, Rust test, the "never start a release build on the treasurer's machine" rule), Development, Build-and-Release (Rust job; why schema changes only add a migration), Glossary (`### tapahtuma`; every page must then link its first mention), README (data is in a local database; the browser build is only for development).

- [ ] **Step 4: Fixtures and screenshots**

`help-fixtures.ts` writes `kirstunvartija-tiedot-esimerkkiyhdistys-ry.json` with `toSettingsFile` instead of `taxman-linkit.json`: the same events, plus Pikkujoulut of the previous year as checked. Retake every image in `public/ohje/` that changed, add `vakioviitteet.png`, following "To retake the screenshots" in `Testing.md`, whose step 4 becomes "Tuo tiedot and save".

- [ ] **Step 5: Run all checks, look at every new image, commit**

Run: `npm run help:fixtures && npm run typecheck && npm test && npm run build && sh scripts/wiki-links.test.sh`
Expected: all pass; the images show only invented data.

```bash
git add -A docs README.md scripts public/ohje src/docs.test.ts index.html
git commit -m "Document vakioviitteet, the database and the transfer file"
```

---

### Task 14: Version 2.0.0 and the acceptance test

**Files:**
- Modify: `package.json`, `package-lock.json`, `.github/workflows/release.yml`

- [ ] **Step 1: Raise the version and write the release notes**

Run: `npm version 2.0.0 --no-git-tag-version`

Release body: name the four tools, and add a section `## Päivitys versioon 2.0.0` before `## Lataus`:

> Tiedot siirtyvät uuteen tietokantaan, kun avaat sovelluksen ensimmäisen kerran. Tarkista ne Vakioviitteissä. Jos samalla viitteellä oli linkkejä kahdelta vuodelta, niistä tuli yksi tapahtuma. Älä käytä enää vanhaa versiota: siinä tehdyt muutokset eivät siirry uuteen.

- [ ] **Step 2: Final checks**

Run: `npm run typecheck && npm test && npm run build && cargo test --manifest-path src-tauri/Cargo.toml -p kirstunvartija-db --locked && npm run desktop:build -- --bundles app`
Expected: all pass. Do **not** start the built app.

Run: `git diff --stat main -- src/domain/bookkeeping src-tauri/tauri.conf.json src-tauri/capabilities`
Expected: nothing.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json .github/workflows/release.yml
git commit -m "Raise the version to 2.0.0 and tell how the data moves"
```

- [ ] **Step 4: Hand the acceptance test to the treasurer**

The treasurer does this with their own data; development never sees it. The build comes from a manual run of the Release workflow, which makes a draft and publishes nothing.

1. Close the app and copy the data folders. On macOS there are two, because the old data is in the web view's own folder: `~/Library/WebKit/io.github.jerealeksanteri.mobilepay-helper` and `~/Library/Application Support/io.github.jerealeksanteri.mobilepay-helper`. On Windows `%LOCALAPPDATA%\io.github.jerealeksanteri.mobilepay-helper` holds both.
2. Install, open, and compare the numbers in the notice and the lists with the old app. If the notice names vakioviitteet, check those first.
3. Run one past event in Maksuvalvonta and compare the result with the earlier one.
4. Close and open again: everything is still there, and the notice does not return.
5. Export with Vie tiedot and check that the file opens in another copy.

- [ ] **Step 5: Release only when the treasurer says so**

After the merge to `main`: `npm version 2.0.0 --allow-same-version` and `git push --follow-tags`. The tag publishes the release.

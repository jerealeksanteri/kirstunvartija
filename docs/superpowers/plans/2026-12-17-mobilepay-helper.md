# MobilePay Helper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the app to MobilePay Helper, add a start menu, and add Bookkeeper's Helper. Bookkeeper's Helper reads an OP statement and MobilePay reports and produces:
- a cleaned statement,
- per-sales-point totals with a split by vakioviite,
- a reconciliation of every settlement,
- the previous-year portion of the year-end settlements.

**Architecture:** Same Vite + TypeScript app and the same Tauri shell. All bookkeeping logic lives in pure, tested functions under `src/domain/bookkeeping/`, which return one `BookkeepingRun` object; the UI under `src/ui/bookkeeping/` only renders it. Hash routing is extracted into a tested `parseRoute`.

**Tech Stack:** Vite 8, TypeScript (strict, `noUncheckedIndexedAccess`), Vitest (node environment), Tauri 2. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-16-mobilepay-helper-design.md`. Read it before any task; the section names below refer to it.

## Global Constraints

- **Commits:** no trailers (no `Co-Authored-By`, no "Generated with"). The author is the repo-local git config; never override it. Write plain sentence-style messages like the existing history (e.g. "Add CSV reader for bank and MobilePay files"), not `feat:` prefixes.
- **Public repo:** no real organisation data anywhere in code, tests, fixtures or docs. That means no real sales-point numbers, names, IBAN or MobilePay merchant id. Use sales point `12345` / `23456`, merchant id `100000`, and references `1834`, `1821`, `1847` (valid 7-3-1 check digits).
- **Money:** integer cents everywhere in the domain. Never sum floats.
- **Privacy:** file contents and results live only in memory. Nothing is written to localStorage, disk (except the cleaned statement the user saves) or `console`. The `Asiakkaan nimi` and `Asiakkaan puhelinnumero` columns are never read into the parsed model.
- **UI copy:** Finnish, matching the existing tone (short, concrete, no jargon). User-facing errors say what to do next.
- **Tests:**
  - Domain code gets Vitest tests next to it (`*.test.ts`). UI has no unit tests; it is verified in the browser (Playwright on `npm run dev`, port 5173) and with one desktop build.
  - `npm run typecheck && npm test` must pass at every commit.
- **Reuse existing UI vocabulary:** `.panel`, `.panel__head`, `.btn*`, `.callout`, `.table`/`.table-wrap`, `.badge`, `.kv`, `.field*`, `.empty*` in `src/styles/components.css`, and icons from the sprite in `index.html`. Add CSS to `components.css` only for new components (drop zone, menu cards, status pills).

## Review Focus

1. **The same file dropped twice** (report or statement). The second copy of a report must not double any sum: every row counts as a duplicate. A second statement asks before replacing → test in Task 10.
2. **A file that is not CSV or not ours** (`.xlsx`, a Kitsas export, an empty file). It shows "Tuntematon tiedosto" with the expected columns, and nothing crashes → test in Task 10.
3. **A statement with no MobilePay rows.** The result says 0 removed, all counts are zero, and the cleaned file is byte-identical to the input → test in Task 10.
4. **A report row with an empty or garbled `Summa`/`Saldo`/`Kirjauspäivä`.** The file errors with the line number; it is not skipped silently → test in Task 6.
5. **Header cells with a BOM, surrounding spaces or different letter case** (e.g. `" kirjauspäivä "`). They still match the configured column names → test in Task 3.

---

## Part A — Rename and start menu

### Task 1: Rename to MobilePay Helper

**Files:**
- Modify:
  - `package.json`: `name` `mobilepay-helper`, `version` `1.0.0`, `description` starting "MobilePay Helper:"
  - `package-lock.json`: run `npm install --package-lock-only`
  - `src/config.ts`: `APP_NAME = 'MobilePay Helper'`; storage keys `mph-settings-v1`, `mph-saved-links-v1`, `mph-mode`
  - `src/domain/settings.ts`: `SETTINGS_FILE_APP = 'mobilepay-helper'`
  - `src/ui/settings-view.ts`: import error text "Tiedosto ei ole MobilePay Helperin asetustiedosto."; `document.title` uses `APP_NAME`
  - `index.html`: `<title>`, `.brand__name`
  - `src-tauri/tauri.conf.json`: `productName` and window `title` "MobilePay Helper"; `identifier` `io.github.jerealeksanteri.mobilepay-helper`; descriptions mention both tools
  - `src-tauri/Cargo.toml`: package `mobilepay-helper`, lib `mobilepay_helper_lib`, description, repository URL `…/mobilepay-helper`
  - `src-tauri/src/main.rs`: `mobilepay_helper_lib::run()`
  - `.github/workflows/release.yml`: `releaseName: MobilePay Helper v__VERSION__`; the release body's app path `"/Applications/MobilePay Helper.app"`
  - `README.md`: title, the Releases URL `…/mobilepay-helper/releases`, every `MobilePay Link Generator` mention; the intro describes the two tools
- Test: `src/domain/settings.test.ts`

**Interfaces:**
- Produces: `APP_NAME = 'MobilePay Helper'`; `SETTINGS_FILE_APP = 'mobilepay-helper'`.

- [ ] **Step 1: Update the settings tests.** In `settings file › round-trips`, expect `file.app` to be `'mobilepay-helper'`. Add `it('imports files written by MobilePay Link Generator')`: `parseSettings({ app: 'mobilepay-link-generator', version: 1, organisation: {...}, salesPoints: [...] })` returns a draft whose organisation equals the input.
- [ ] **Step 2: Run** `npx vitest run src/domain/settings.test.ts`. Expected: the round-trip test FAILS on `app`; the legacy test already passes, because `parseSettings` ignores `app`. Keep the legacy test as a regression guard.
- [ ] **Step 3: Apply all renames listed under Files.** Then run `grep -rniE 'link generator|mplg|mobilepay-link-generator|mobilepay_link_generator' --exclude-dir={node_modules,target,dist,.git,gen} --exclude=package-lock.json --exclude=Cargo.lock .`. Only the two legacy-import mentions in the test and `docs/` may remain.
- [ ] **Step 4: Regenerate lockfiles.** Run `npm install --package-lock-only` and `cargo update -p mobilepay-helper --manifest-path src-tauri/Cargo.toml` (or `cargo check`). Expected: `Cargo.lock` lists `name = "mobilepay-helper"`.
- [ ] **Step 5: Run** `npm run typecheck && npm test && npm run build`. Expected: all pass.
- [ ] **Step 6: Commit:** "Rename the app to MobilePay Helper".

### Task 2: Start menu and routing

**Files:**
- Create: `src/routing.ts`, `src/routing.test.ts`
- Modify:
  - `index.html`:
    - add `<main id="menu-view">` before `#main`: a `.page-head` and two `.menu-card` links (`#/linkit`, `#/kirjanpito`), each with an icon, a name and one sentence
    - add an empty `<main id="bookkeeping-view" hidden>` with a `.page-head` "Kirjanpito" placeholder (filled in Task 11)
    - add `<span class="brand__tool" id="brand-tool">` in the topbar
    - set the settings back link `href="#/"`
  - `src/main.ts`: replace `route()` with a `parseRoute`-based switch
  - `src/styles/components.css`: `.menu`, `.menu-card`
- Test: `src/routing.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Route =
    | { view: 'menu' } | { view: 'links' } | { view: 'bookkeeping' }
    | { view: 'settings'; template: boolean };
  export function parseRoute(hash: string): Route;
  ```
  `main.ts` keeps one function `showView(id: 'menu-view' | 'main' | 'bookkeeping-view' | 'settings-view')` that unhides exactly one `<main>`. Task 11 hooks into it.

- [ ] **Step 1: Write the failing tests** in `src/routing.test.ts`:
  ```ts
  expect(parseRoute('')).toEqual({ view: 'menu' });
  expect(parseRoute('#/')).toEqual({ view: 'menu' });
  expect(parseRoute('#/linkit')).toEqual({ view: 'links' });
  expect(parseRoute('#/kirjanpito')).toEqual({ view: 'bookkeeping' });
  expect(parseRoute('#/asetukset')).toEqual({ view: 'settings', template: false });
  expect(parseRoute('#/asetukset/pohja')).toEqual({ view: 'settings', template: true });
  expect(parseRoute('#/tuntematon')).toEqual({ view: 'menu' });
  ```
- [ ] **Step 2: Run** `npx vitest run src/routing.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `parseRoute`.** Then wire up `main.ts`:
  - First launch (no settings) forces the settings view in setup mode, as now.
  - `saveSettings` navigates to `#/` (the menu).
  - `#brand-tool` shows "Maksulinkit", "Kirjanpito" or nothing.
  - `document.title` is `"<tool> · MobilePay Helper"`, or `APP_NAME` on the menu.
  - Settings opened from a tool returns to the menu.
  - The skip link focuses the visible `<main>`.
  - `#main`'s accent-preview reset stays on leaving settings.
- [ ] **Step 4: Run** `npx vitest run src/routing.test.ts`. Expected: PASS. Then `npm run typecheck && npm test`.
- [ ] **Step 5: Verify in the browser (Playwright, dev server):**
  - With cleared storage: setup → save → the menu shows.
  - Each card opens its tool, and the brand link returns to the menu.
  - `#/asetukset/pohja` still opens the template editor.
  - Check in light and dark mode at 1280 px and 390 px.
- [ ] **Step 6: Commit:** "Add a start menu and route the two tools".

---

## Part B — Bookkeeping domain (pure, no DOM)

All files go in `src/domain/bookkeeping/`. Test fixtures live in `src/domain/bookkeeping/fixtures.ts`, which tests import and the app never imports.

### Task 3: Values, CSV reader and column matching

**Files:**
- Create: `values.ts`, `csv.ts`, `fixtures.ts`, `values.test.ts`, `csv.test.ts`

**Interfaces:**
- Produces (`values.ts`):
  ```ts
  /** '+0,9' → 90, '-12,50' → -1250, '17.00' → 1700, '-133.60' → -13360, '1 234,50' → 123450; anything else → null. */
  export function parseCents(raw: string): number | null;
  /** '01.10.2026' → '2026-10-01'; '2026-01-08' and '2026-01-08 16:40:38' → '2026-01-08'; else null. */
  export function parseDate(raw: string): string | null;
  /** 123450 → '1 234,50' (no-break space grouping, as formatNumber); -240 → '−2,40'. */
  export function formatCents(cents: number): string;
  /** 123450 → '1234,50'; -240 → '-2,40'. For pasting into Kitsas. */
  export function centsForClipboard(cents: number): string;
  ```
- Produces (`csv.ts`):
  ```ts
  export interface CsvRecord { readonly line: number; readonly fields: readonly string[]; readonly byteStart: number; readonly byteEnd: number }
  export interface CsvTable {
    readonly encoding: 'utf-8' | 'windows-1252'; readonly bom: boolean; readonly delimiter: ';' | ',';
    readonly header: readonly string[];   // trimmed, BOM removed
    readonly headerRecord: CsvRecord;
    readonly records: readonly CsvRecord[]; // data rows; blank lines skipped
  }
  export function readCsv(bytes: Uint8Array): CsvTable;
  export type ColumnMatch<K extends string> =
    | { readonly ok: true; readonly index: Readonly<Record<K, number>> }
    | { readonly ok: false; readonly missing: readonly string[] };
  export function matchColumns<K extends string>(header: readonly string[], wanted: Readonly<Record<K, string>>): ColumnMatch<K>;
  ```
  `byteEnd` is exclusive and includes the record's line terminator (`\n` or `\r\n`) when it has one. `line` is the 1-based physical line where the record starts. Header matching trims, ignores case and ignores a leading BOM.
- Produces (`fixtures.ts`):
  - `opCsv(rows: OpRow[], opts?: { eol?: '\n' | '\r\n'; encoding?: 'utf-8' | 'windows-1252'; trailingEol?: boolean }): Uint8Array`, which writes the ten OP columns from the spec, `;`-separated.
  - `mpCsv(rows: MpRow[], opts?: { bom?: boolean; newestFirst?: boolean; quoteAll?: boolean }): Uint8Array`, which writes all 21 MobilePay columns, `,`-separated, with RFC 4180 quoting where needed (always when `quoteAll`).
  - `ledger(sp: string, days: LedgerDay[], opts?: { name?: string; payoutEvery?: number }): MpRow[]`, which builds a consistent saldo chain:
    - each sale is a `Toteutunut` row with `Palkkio` −30 cents;
    - one `Palkkiot vähennetty` row per day;
    - a `Maksu suunniteltu` row after every `payoutEvery` days (default 1), but only when the saldo is positive. A day ending with a negative saldo gets no payout, so the next settlement spans several days. Its `Tilaustunnus/Viite` is `mobilePayRef(sp, lastDay).report`;
    - optional refunds and optional extra rows (`extra`: any `Tyyppi` and amount, e.g. `Laskutettu saldon korotus`, `Hyvityslasku`, `Korjaus` or an unknown type), all chained into the saldo.
  - `mobilePayRef(sp: string, isoDate: string): { bank: string; report: string }`. It follows the Finnish default `02{sales point, 8 digits}001{DDMMYY}{check}`: e.g. `('12345', '2026-01-08')` → report `'02000123450010801269'`, bank `'2000 12345 00108 01269'` (leading zero dropped, grouped by 5 from the right; the last digit may be any digit).
  - `mpCsv` takes `opts.omit?: string[]` to drop columns (used for a report downloaded without `Viesti`).
  - Types: `OpRow { date: string; amount: string; ref?: string; payer?: string; explanation?: string; message?: string }`, `MpRow` (one optional string per MobilePay column, keyed by short English names), `LedgerDay { date: string; sales: { cents: number; message?: string }[]; refunds?: number[]; extra?: { type: string; cents: number }[] }`.

- [ ] **Step 1: Write the failing tests.** `values.test.ts` covers every example in the doc comments above, plus `parseCents('')`, `parseCents('abc')`, `parseCents('1,2,3')` → `null` and `parseDate('31.02.2026')` → `null`.

  `csv.test.ts`:
  - `it('reads a UTF-8 file with BOM and comma delimiter')`: `bom` true, `delimiter` `','`, `header[0]` `'Myyntipaikka'`.
  - `it('decodes Windows-1252')`: bytes `[0x4B,0x69,0x72,0x6A,0x61,0x75,0x73,0x70,0xE4,0x69,0x76,0xE4,0x3B,0x58,0x0A,…]` give header `'Kirjauspäivä'` and `encoding` `'windows-1252'`.
  - `it('handles quoted commas, doubled quotes and newlines inside quotes')`: `a,"b,c","say ""hi""","x\ny"` gives 4 fields, and the next record's `line` is 3.
  - `it('records byte ranges that slice back to the original record')`: with CRLF and the multi-byte `ä`, `new TextDecoder().decode(bytes.slice(r.byteStart, r.byteEnd))` equals the record's raw text including `\r\n`.
  - `it('handles a last record without a line terminator')`.
  - `it('matches columns ignoring case, spaces and BOM')`: header `['﻿ Kirjauspäivä ', 'SUMMA']` matches `{ date: 'kirjauspäivä', amount: 'Summa' }`. *(Review Focus 5)*
  - `it('lists missing columns')`: `missing` equals `['Saldo']`.
- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping`. Expected: FAIL.
- [ ] **Step 3: Implement `values.ts` and `csv.ts`.**
  - Decoding: try `new TextDecoder('utf-8', { fatal: true })`, and on failure fall back to `new TextDecoder('windows-1252')`. Strip `EF BB BF`.
  - Delimiter: the one of `;` and `,` that occurs more often outside quotes in the first record.
  - Parsing: a single-pass RFC 4180 state machine over the decoded text, recording char offsets.
  - Byte offsets: for Windows-1252 they equal char offsets; for UTF-8, accumulate `TextEncoder().encode(segment).length`. Add 3 when a BOM was present.
- [ ] **Step 4: Implement `fixtures.ts`.** Add one smoke test (`fixtures.test.ts`): `readCsv(mpCsv(ledger('12345', [{ date: '2026-01-08', sales: [{ cents: 1700 }, { cents: 1700 }] }])))` has 4 records, the last saldo is `'0.00'`, and the last type is `Maksu suunniteltu`.
- [ ] **Step 5: Run** `npx vitest run src/domain/bookkeeping`. Expected: PASS.
- [ ] **Step 6: Commit:** "Add CSV reader and value parsers for bookkeeping files".

### Task 4: Bookkeeping settings

**Files:**
- Create: `src/domain/bookkeeping/settings.ts`, `src/domain/bookkeeping/settings.test.ts`
- Modify: `src/domain/settings.ts`, `src/domain/settings.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface OpColumns { bookingDate: string; valueDate: string; amount: string; kind: string; explanation: string; payer: string; payerAccount: string; reference: string; message: string; archiveId: string }
  export interface MpColumns { salesPoint: string; shortNumber: string; bookingDate: string; type: string; amount: string; balance: string; message: string; payoutReference: string; plannedPayoutDate: string }
  export interface MpTypes { sale: string; refund: string; fees: string; payout: string; topUp: string; creditNote: string; correction: string }
  export interface BookkeepingSettings {
    readonly payerNames: readonly string[];
    readonly statementExplanation: string;
    readonly referencePattern: string;
    readonly refIgnoreSpaces: boolean;
    readonly refIgnoreLeadingZeros: boolean;
    readonly types: Readonly<MpTypes>;
    readonly opColumns: Readonly<OpColumns>;
    readonly mpColumns: Readonly<MpColumns>;
  }
  export const DEFAULT_BOOKKEEPING: BookkeepingSettings; // values exactly as in the spec's Asetukset table
  export function validateBookkeeping(d: BookkeepingSettings): { settings: BookkeepingSettings | null; errors: Record<string, string> };
  export function parseBookkeeping(data: unknown): BookkeepingSettings; // missing/invalid fields → defaults, field by field
  export function referenceKey(raw: string, s: BookkeepingSettings): string;
  /** Tests the pattern against the reference with whitespace removed; returns the `myyntipaikka` group without leading zeros, or null. */
  export function salesPointFromReference(raw: string, s: BookkeepingSettings): string | null;
  /** ISO date from the optional `paiva` group (DDMMYY), or null. */
  export function settlementDateFromReference(raw: string, s: BookkeepingSettings): string | null;
  ```
- `Settings` gains `readonly bookkeeping: BookkeepingSettings`. `emptySettings()` uses `DEFAULT_BOOKKEEPING`. `validateSettings` merges `bk:*` errors. `toSettingsFile` writes `version: 2` including `bookkeeping`. `parseSettings` sets `bookkeeping: parseBookkeeping(o.bookkeeping)`.

- [ ] **Step 1: Write the failing tests.**
  - `DEFAULT_BOOKKEEPING.payerNames` equals `['VIPPS MOBILEPAY AS', 'VIPPS']`.
  - `DEFAULT_BOOKKEEPING.types` equals `{ sale: 'Toteutunut', refund: 'Hyvitys', fees: 'Palkkiot vähennetty', payout: 'Maksu suunniteltu', topUp: 'Laskutettu saldon korotus', creditNote: 'Hyvityslasku', correction: 'Korjaus' }`.
  - `DEFAULT_BOOKKEEPING.referencePattern` is `'^0?2(?<myyntipaikka>\\d{8})001(?<paiva>\\d{6})\\d$'`.
  - `settlementDateFromReference('2000 12345 00130 09262', D)` returns `'2026-09-30'` (`paiva` = DDMMYY, year 20YY). It returns null when the pattern has no `paiva` group, does not match, or gives an invalid date.
  - `salesPointFromReference('2000 12345 00108 01269', D)` and `salesPointFromReference('02000123450010801269', D)` both return `'12345'` (group with leading zeros stripped). `salesPointFromReference('1834', D)` returns `null`.
  - `referenceKey('2000 12345 00108 01269', D)` and `referenceKey('02000123450010801269', D)` both return `'2000123450010801269'`.
  - With `refIgnoreLeadingZeros: false`, the two keys differ.
  - `validateBookkeeping`:
    - pattern `'('` → `errors['bk:referencePattern']` is `'Lauseke ei ole kelvollinen.'`;
    - pattern `'^\\d+$'` → `'Lausekkeesta puuttuu ryhmä (?<myyntipaikka>…).'`;
    - empty `payerNames` → `errors['bk:payerNames']`;
    - an empty column name → `errors['bk:mp:balance']` (key pattern `bk:op:<key>` / `bk:mp:<key>` / `bk:type:<key>`).
    - Names and payer lines are trimmed; blank payer lines are dropped.
  - `parseBookkeeping(undefined)` equals `DEFAULT_BOOKKEEPING`. `parseBookkeeping({ statementExplanation: 'X' })` changes only that field.
  - In `settings.test.ts`, the round-trip keeps `bookkeeping`, `file.version` is `2`, and a version-1 file gets `DEFAULT_BOOKKEEPING`.
- [ ] **Step 2: Run** `npx vitest run src/domain`. Expected: FAIL.
- [ ] **Step 3: Implement.** Compile the pattern with `new RegExp(pattern)` inside try/catch, and check `/\(\?<myyntipaikka>/`.
- [ ] **Step 4: Run** `npm run typecheck && npm test`. Expected: PASS. (`settings-view.ts` passes `bookkeeping` through unchanged until Task 12. Add `bookkeeping: current?.bookkeeping ?? DEFAULT_BOOKKEEPING` to `readDraft` via a closure variable that `fill` sets.)
- [ ] **Step 5: Commit:** "Add bookkeeping settings with defaults and validation".

### Task 5: OP statement parsing and MobilePay recognition

**Files:**
- Create: `src/domain/bookkeeping/statement.ts`, `src/domain/bookkeeping/statement.test.ts`

**Interfaces:**
- Consumes: `readCsv`, `matchColumns`, `parseCents`, `parseDate` (Task 3); `BookkeepingSettings`, `referenceKey` (Task 4).
- Produces:
  ```ts
  export type StatementRowKind = 'mobilepay' | 'suspect' | 'other';
  export interface StatementRow {
    readonly record: number;          // index into table.records
    readonly line: number;
    readonly bookingDate: string;     // ISO
    readonly amountCents: number;
    readonly reference: string;       // as in file
    readonly referenceKey: string;
    readonly payer: string;
    readonly explanation: string;
    readonly kind: StatementRowKind;
    readonly salesPoint: string | null; // from the pattern group, for 'mobilepay' and 'suspect'
    readonly settlementDate: string;    // settlementDateFromReference, falling back to bookingDate
  }
  export interface Statement { readonly fileName: string; readonly table: CsvTable; readonly rows: readonly StatementRow[]; readonly from: string; readonly to: string }
  export type ParseResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };
  export function parseStatement(fileName: string, table: CsvTable, s: BookkeepingSettings): ParseResult<Statement>;
  ```

- [ ] **Step 1: Write the failing tests** (fixtures from `opCsv`):
  - `it('recognises a MobilePay settlement')`: row `{ date: '01.10.2026', amount: '+133,60', ref: '2000 12345 00130 09262', payer: 'VIPPS MOBILEPAY AS,', explanation: 'VIITESIIRTO' }` → `kind` `'mobilepay'`, `salesPoint` `'12345'` (via `salesPointFromReference`), `settlementDate` `'2026-09-30'`, `amountCents` 13360, `bookingDate` `'2026-10-01'`.
  - `it('accepts the shorter payer name VIPPS AS')` → `'mobilepay'`.
  - `it('flags a matching reference with an unknown payer as suspect')`: payer `'NEW NAME OY'` → `'suspect'`.
  - `it('flags a matching reference with a different explanation as suspect')`.
  - `it('leaves ordinary rows alone')`: a row with reference `'1834'` → `'other'`.
  - `it('keeps an outgoing payment to Vipps MobilePay')`: row `{ date: '20.12.2026', amount: '-83,51', ref: 'RF18 5390 0754 7034', payer: 'VIPPS MOBILEPAY AS', explanation: 'TILISIIRTO' }` (a top-up invoice payment) → `kind` `'other'`, and `salesPoint` is null. The name matches, but the reference does not match the settlement pattern, so the row stays on the statement. Task 10 asserts it is still in the cleaned file.
  - `it('reports the date range')`: `from`/`to` are the min/max booking dates.
  - `it('fails with the line number on a bad amount')`: the error contains `'rivi 3'` and `'Määrä EUROA'`.
  - `it('fails listing missing columns')`: the error contains the missing column name.
- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping/statement.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Payer matching: uppercase, collapse whitespace, strip trailing `,.;` from both sides, then `startsWith` any configured name. The pattern is tested against the reference with all whitespace removed.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit:** "Parse OP statements and recognise MobilePay settlements".

### Task 6: MobilePay report parsing and merging

**Files:**
- Create: `src/domain/bookkeeping/report.ts`, `src/domain/bookkeeping/report.test.ts`

**Interfaces:**
- Consumes: Tasks 3–4.
- Produces:
  ```ts
  export type ReportRowType = 'sale' | 'refund' | 'fees' | 'payout' | 'topUp' | 'creditNote' | 'correction' | 'unknown';
  export interface ReportRow {
    readonly fileName: string; readonly line: number;
    readonly salesPoint: string; readonly salesPointName: string;
    readonly bookingDate: string; readonly type: ReportRowType; readonly rawType: string;
    readonly amountCents: number; readonly balanceCents: number;
    readonly message: string; readonly payoutReference: string; readonly plannedPayoutDate: string;
    readonly key: string; // all raw fields of the record joined by '\u001f', used only for de-duplication
  }
  export function parseReport(fileName: string, table: CsvTable, s: BookkeepingSettings): ParseResult<readonly ReportRow[]>;
  ```
  `ReportRow` deliberately has no name or phone fields.

- [ ] **Step 1: Write the failing tests:**
  - `it('requires Viesti and explains how to download it')`: `mpCsv(rows, { omit: ['Viesti'] })` → `ok: false`, error exactly "Raportista puuttuu Viesti-sarake, joten maksuja ei voi jakaa vakioviitteille. Lataa raportti uudelleen MobilePayn portaalista ja valitse latauksessa Henkilökohtaiset tiedot."
  - `it('maps types from settings')`: the seven spec types map to their `ReportRowType`; `'Jotain uutta'` → `'unknown'` with `rawType` kept.
  - `it('reads amounts with a decimal point and quoted fields')`: `mpCsv(…, { quoteAll: true })` with a message containing a comma → `amountCents` and `message` are correct.
  - `it('reads several sales points from one file')`: rows for `12345` and `23456` keep their own `salesPoint`.
  - `it('fails with the line number on an empty Saldo')`: the error contains `'rivi 4'` and `'Saldo'`. *(Review Focus 4)*
  - `it('fails with the line number on an unreadable Kirjauspäivä')`.
  - `it('does not expose customer name or phone')`: `Object.keys(row)` contains neither `name` nor `phone`, and no value equals the fixture name `'Testi Asiakas'` (except inside `key`).
- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping/report.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Check `Viesti` separately from the other columns so its absence gives the message above. Type matching uses trimmed, case-insensitive comparison. `Palkkio` and `Nettosumma` are not read.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit:** "Parse MobilePay reports".

### Task 7: Ledgers, periods and settlements

**Files:**
- Create: `src/domain/bookkeeping/settlements.ts`, `src/domain/bookkeeping/settlements.test.ts`

**Interfaces:**
- Consumes: `ReportRow` (Task 6).
- Produces:
  ```ts
  export type PeriodSums = Readonly<Record<Exclude<ReportRowType, 'payout'>, number>>; // cents per type, payout row excluded
  export type PeriodIssue = 'incomplete-start' | 'sum-mismatch';
  export interface Period {
    readonly salesPoint: string; readonly salesPointName: string;
    readonly rows: readonly ReportRow[];         // includes the closing row
    readonly end: 'payout' | 'open';
    readonly payoutReference: string | null;     // raw Tilaustunnus/Viite of the payout row
    readonly payoutCents: number | null;         // −Summa of the payout row (positive)
    readonly openingBalanceCents: number;
    readonly firstDate: string; readonly lastDate: string;
    readonly sums: PeriodSums;
    readonly issues: readonly PeriodIssue[];
    readonly unknownTypes: readonly { readonly rawType: string; readonly count: number; readonly cents: number }[];
  }
  export type Ledger =
    | { readonly ok: true; readonly salesPoint: string; readonly salesPointName: string; readonly periods: readonly Period[] }
    | { readonly ok: false; readonly salesPoint: string; readonly salesPointName: string; readonly error: string };
  export function buildLedgers(reports: readonly (readonly ReportRow[])[]): { readonly ledgers: readonly Ledger[]; readonly duplicates: number };
  ```

  Algorithm (spec, "Tilitysten muodostus raporteista"):
  1. Split each file's rows by `salesPoint`, keeping file order.
  2. Orient each file's slice: forward if `balance[i] === balance[i-1] + amount[i]` for all i ≥ 1, otherwise reversed if that holds for the reversed slice. If neither holds, the ledger errors with "Saldo ei täsmää rivillä N (tiedosto X) – tiedosto on muokattu tai rivejä puuttuu."
  3. Sort the oriented slices by their first `bookingDate` and concatenate them, dropping rows whose `key` was already seen (count `duplicates`).
  4. Re-check the chain across the joins. A break gives the same error, naming both files ("raporttien väliin jää aukko").
  5. Cut periods after each `payout` row **only**. Top-up, credit note, correction and unknown rows stay inside the period. Trailing rows after the last payout form one `open` period.
  6. `openingBalanceCents = rows[0].balance − rows[0].amount`; a value ≠ 0 gives `incomplete-start`. Only the first period of a ledger can have it, because every later period starts after a payout at saldo 0.
  7. For complete payout periods (no `incomplete-start`), the sum of `amountCents` over all non-payout rows ≠ `payoutCents` gives `sum-mismatch`. Unknown rows are included in that sum and listed in `unknownTypes`; they are not an issue by themselves.

  Fees come **only** from `fees` rows.

- [ ] **Step 1: Write the failing tests** (`ledger()` + `mpCsv()` + `readCsv()` + `parseReport()`; add a helper `rowsOf(bytes)` in the test file):
  - `it('makes one settlement per payout with daily payouts')`: 3 days → 3 payout periods, each `sums.sale`/`fees`/`payoutCents` consistent, no issues.
  - `it('makes one settlement per week with weekly payouts')`: 7 days with `payoutEvery: 7` → 1 period, `firstDate` day 1, `lastDate` day 7, containing 7 fees rows.
  - `it('handles monthly payouts the same way')`: 30 days with `payoutEvery: 30` → 1 period.
  - `it('reads newest-first files')`: `mpCsv(…, { newestFirst: true })` gives the same periods as oldest-first.
  - `it('errors on a broken saldo chain')`: edit one balance → `ok: false`, and the error contains `'rivillä'`.
  - `it('marks a report that starts mid-period')`: drop the first two rows of a weekly ledger → the first period has `incomplete-start`.
  - `it('rolls negative-saldo days into the next settlement')`: with daily payouts, day 2's refunds exceed its sales, so there is no payout after day 2 → the period after day 1's payout covers days 2–3 and has no issues.
  - `it('keeps top-up, credit note and correction rows inside the settlement')`: `end` stays `'payout'`, and `sums.topUp`, `sums.creditNote` and `sums.correction` carry their amounts.
  - `it('includes unknown types in the reconciliation sum')`: an extra row `{ type: 'Uusi tyyppi', cents: -50 }` → no `sum-mismatch`; `unknownTypes` is `[{ rawType: 'Uusi tyyppi', count: 1, cents: -50 }]`.
  - `it('keeps the last unpaid rows as an open period')`.
  - `it('merges overlapping files and counts duplicates')`: Jan–Jun and May–Dec slices of one ledger → the periods equal the full ledger's, and `duplicates` equals the overlap row count.
  - `it('merges a combined file with a separate file of another sales point')`.
  - `it('counts fees once')`: two reports, identical except every `Toteutunut` row's `Palkkio` column (−30 vs −999) → `buildLedgers` results are deep-equal (ignoring `key`), and `sums.fees` equals the sum of the `Palkkiot vähennetty` rows.
- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping/settlements.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `buildLedgers`** following the algorithm above.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit:** "Group MobilePay rows into settlements using the saldo chain".

### Task 8: Reconciliation, totals and previous-year split

**Files:**
- Create: `src/domain/bookkeeping/reconcile.ts`, `src/domain/bookkeeping/reconcile.test.ts`

**Interfaces:**
- Consumes: `Statement`, `StatementRow` (Task 5); `Ledger`, `Period` (Task 7); `referenceKey` (Task 4); `isReference`, `normaliseReference` (`src/domain/reference.ts`); `SalesPoint` (`src/domain/settings.ts`).
- Produces:
  ```ts
  export type MatchStatus = 'ok' | 'difference' | 'check' | 'missing' | 'incomplete';
  export interface Match {
    readonly row: StatementRow; readonly period: Period | null; readonly status: MatchStatus;
    readonly differenceCents: number;  // row.amountCents − period.payoutCents; 0 when missing
    readonly notes: readonly string[]; // Finnish, e.g. the unknown-type note
  }
  export interface Totals {
    readonly sale: number; readonly refund: number; readonly fees: number;
    readonly other: readonly { readonly type: string; readonly cents: number }[]; // top-up, credit note, correction, unknown (raw type name); only non-zero
    readonly net: number;
  }
  export interface SalesPointTotals {
    readonly salesPoint: string; readonly name: string; readonly settlements: number; readonly totals: Totals;
    readonly references: readonly { readonly reference: string; readonly saleCents: number; readonly count: number }[] | null;
    readonly noReference: { readonly saleCents: number; readonly count: number; readonly items: readonly { readonly date: string; readonly cents: number; readonly message: string }[] };
    readonly refunds: readonly { readonly date: string; readonly cents: number }[];
    readonly voucher: readonly VoucherLine[];
  }
  export interface VoucherLine {
    readonly label: string;                 // 'Pankki' | 'Netto (siirtosaamisia vastaan)' | 'MobilePay-palkkiot' | 'Myynti, viite 1834' | 'Myynti ilman viitettä' | 'Myynti' | raw type name
    readonly debit: number; readonly credit: number; // cents, both ≥ 0, one of them 0
    readonly chooseAccount: boolean;        // true → UI shows "valitse tili Kitsaassa"
    readonly needsAction: string | null;    // 'Tuntematon rivityyppi – selvitä, mitä se on, ennen kuin kirjaat.' for unknown types
  }
  export interface Reconciliation {
    readonly matches: readonly Match[];
    readonly current: readonly SalesPointTotals[];
    readonly previousYear: readonly SalesPointTotals[];
    readonly notOnStatement: readonly Period[];   // payout periods not matched
    readonly unpaid: readonly Period[];           // open periods with rows dated inside statement from..to
    readonly suspects: readonly StatementRow[];
    readonly ledgerErrors: readonly string[];
    readonly counts: { readonly ok: number; readonly difference: number; readonly check: number; readonly missing: number; readonly incomplete: number };
    readonly incompleteNotices: readonly string[]; // one per incomplete settlement on the statement
    readonly needsAction: readonly { readonly salesPoint: string; readonly rawType: string; readonly count: number; readonly cents: number }[];
  }
  export function reconcile(statement: Statement, ledgers: readonly Ledger[], salesPoints: readonly SalesPoint[], s: BookkeepingSettings): Reconciliation;
  ```

  Rules (spec, "Kuukausi ja tilitysten valinta", "Täsmäytys", "Summat myyntipaikoittain", "Siirtosaamiset"):
  - Match on `referenceKey(payoutReference) === row.referenceKey`.
  - Status:
    - `missing`: no period found. Note: "Tiliotteella on myyntipaikan <row.salesPoint> tilitys <d.m.yyyy of row.settlementDate>, jota ei löydy raporteista. Lataa myyntipaikan <row.salesPoint> raportti, joka kattaa tämän päivän." The number is the reference's sales point, not a Link Generator label, so it matches what the user searches for in the MobilePay portal.
    - `difference`: the amounts differ.
    - `incomplete`: the period has `incomplete-start`. This is not a reconciliation error. It is not compared, its rows are excluded from all totals, and `incompleteNotices` gets "Myyntipaikan <name> raportti alkaa kesken tilitysjakson, joten tilitykseltä <d.m.yyyy of row.settlementDate> puuttuu rivejä. Puhdistettua tiliotetta ja tositerivejä ei voi ladata, ennen kuin lataat raportin, joka alkaa aikaisemmasta päivästä." An incomplete period that is not on the statement produces nothing.
    - `check`: the period has `sum-mismatch`.
    - Note for `difference` and `check`: "Myyntipaikan <row.salesPoint> tilityksen <d.m.yyyy of row.settlementDate> summa raportissa (<report> €) ei vastaa tiliotetta (<statement> €). Selvitä ero ennen latausta."
    - `ok`: none of the above. Unknown types never change the status. They add the note "Tilityksessä on tuntematon rivityyppi <type> (<n> kpl, <amount> €)." and an entry in `needsAction`.
  - Totals use only matched periods with status other than `incomplete` and `missing`. Each row goes to `previousYear` when `year(row.bookingDate) < year(match.row.bookingDate)`, otherwise to `current`.
  - `fees` is the sum of `fees` rows only. `net` is the sum of all non-payout rows' `amountCents` per bucket. Over both buckets, the net of the matched settlements equals the sum of their statement amounts when everything matches.
  - Names: the Link Generator sales point label if its `number` equals `salesPoint`, else `salesPointName`.
  - `references` is non-null when at least one sale has `isReference(message)`. It is keyed by `normaliseReference(message)` and sorted by reference.
  - Sales without a valid reference go to `noReference`.
  - Order: sales points sorted by name; matches by booking date, then sales point.
  - `voucher` per bucket, built from that bucket's totals:
    - debit `Pankki` = net (label `Netto (siirtosaamisia vastaan)` in `previousYear`); when net < 0, it is a credit instead;
    - debit `MobilePay-palkkiot` = −fees;
    - credit sales: one line per reference (`Myynti, viite <ref>`) plus `Myynti ilman viitettä`, or a single `Myynti` line when `references` is null;
    - one line per refund / top-up / credit note / correction / unknown type (raw type name as label), with `chooseAccount: true`; negative amounts are debit, positive credit;
    - unknown types also get `needsAction`;
    - zero lines are omitted.

- [ ] **Step 1: Write the failing tests** (statement via `opCsv` using `mobilePayRef(...).bank`; reports via `ledger`):
  - `it('matches settlements by reference and marks them ok')`.
  - `it('takes exactly the settlements on the statement')`: the report covers Sep 25 – Nov 5 and the statement covers October, with one settlement dated 30.9. booked by OP on 1.10. → that settlement is included; September-booked and November-booked ones go to `notOnStatement`.
  - `it('reports a statement row without a report settlement as missing')`: the note text is exactly as above.
  - `it('reports amount differences')`: the statement says 133,61 → `difference`, `differenceCents` 1.
  - `it('marks sum-mismatch as check')`.
  - `it('reports a mid-period report start as incomplete, not as an error')`: drop the first rows of a weekly ledger whose settlement is on the statement → status `incomplete`, `counts.check` 0 and `counts.difference` 0, the totals exclude that settlement, and `incompleteNotices[0]` is exactly the text above.
  - `it('ignores an incomplete period that is not on the statement')`.
  - `it('always balances the voucher')`: for fixtures with refunds, top-up (+), credit note (−), correction (+ and −), an unknown type and a cross-year split, every bucket's `sum(debit) === sum(credit)`, and net = sale + fees + all other items (signed).
  - `it('marks unknown types as needing action without failing the match')`: status `ok`, the voucher line has `needsAction` set, and the run's `needsAction` lists the type.
  - `it('splits sales by vakioviite and lists the rest as no reference')`:
    - sales: `1834` ×2 (1700 each), `1821` ×1 (2500), `''` ×1 (500), `'kalja'` ×1 (300);
    - expected `references` `[{ reference: '1821', saleCents: 2500, count: 1 }, { reference: '1834', saleCents: 3400, count: 2 }]`;
    - expected `noReference` `{ saleCents: 800, count: 2, … }`.
  - `it('does not split sales points without any vakioviite')` → `references` null.
  - `it('lists refunds separately')`.
  - `it('uses Link Generator names when the number matches')`.
  - `it('splits a weekly settlement across the year boundary row by row')`:
    - a weekly settlement covers 29.12.2026–4.1.2027 and is booked by OP on 5.1.2027;
    - the rows dated 29.–31.12. (sales, refunds and fees rows) go to `previousYear`, the rest to `current`;
    - `previousYear.net + current.net` equals the statement amount.
  - `it('puts the open period inside the statement range into unpaid')`.
  - `it('adds a note for a top-up')`: the matching settlement's notes include "Saldo oli negatiivinen, ja MobilePay laskuttaa 83,51 € erikseen. Kirjaa lasku sen maksun yhteydessä."
  - `it('adds a note for unknown types without changing the status')`: status `ok`, and the note names the type, count and amount.
  - `it('takes fees from Palkkiot vähennetty rows only')`: `totals.fees` equals the sum of fee rows, and the reconciliation uses `Summa` (see the Task 7 test that changes the `Palkkio` column).
  - `it('passes suspects through')`.
- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping/reconcile.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `reconcile`.**
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit:** "Reconcile settlements and compute totals by sales point".

### Task 9: Cleaned statement

**Files:**
- Create: `src/domain/bookkeeping/clean.ts`, `src/domain/bookkeeping/clean.test.ts`

**Interfaces:**
- Consumes: `CsvTable`, `CsvRecord` (Task 3).
- Produces:
  ```ts
  export function cleanStatement(bytes: Uint8Array, table: CsvTable, removeRecords: readonly number[]): Uint8Array;
  export function cleanedFileName(fileName: string): string; // 'tiliote.csv' → 'tiliote-ilman-mobilepay.csv'; 'x' → 'x-ilman-mobilepay.csv'
  ```

- [ ] **Step 1: Write the failing tests:**
  - `it('removes only the given records and keeps every other byte')`: a Windows-1252 + CRLF statement with 5 rows; remove rows 1 and 3 → the result equals the concatenation of the original byte slices of the header and rows 0, 2, 4.
  - `it('keeps a missing final newline')`: the input has no trailing EOL and the last row is removed → the output also ends without an EOL (the previous row's terminator is dropped).
  - `it('returns identical bytes when nothing is removed')`.
  - `cleanedFileName` cases as above.
- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping/clean.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Copy the byte ranges between removed records' `[byteStart, byteEnd)`. Special case: when the file's last byte is not `\n` and the last kept record precedes removed trailing records, trim that record's terminator.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit:** "Write the cleaned statement byte for byte".

### Task 10: Orchestrator

**Files:**
- Create: `src/domain/bookkeeping/index.ts`, `src/domain/bookkeeping/index.test.ts`

**Interfaces:**
- Consumes: Tasks 3–9.
- Produces:
  ```ts
  export interface InputFile { readonly name: string; readonly bytes: Uint8Array }
  export type FileKind = 'statement' | 'report' | 'unknown';
  export interface FileStatus {
    readonly name: string; readonly kind: FileKind; readonly ok: boolean;
    readonly rows: number;
    readonly from: string | null; readonly to: string | null;   // ISO booking-date range
    readonly salesPoints: readonly string[];                      // reports only, display names
    readonly error: string | null;                                // Finnish
  }
  export interface BookkeepingResult extends Reconciliation {
    readonly statement: { readonly fileName: string; readonly from: string; readonly to: string; readonly multiMonth: boolean; readonly totalRows: number; readonly removedRows: number; readonly keptRows: number };
    readonly duplicates: number;
    readonly cleaned: Uint8Array | null;   // null when the gate is closed
    readonly cleanedFileName: string;
    readonly gate: { readonly open: true } | { readonly open: false; readonly reasons: readonly string[] };
    readonly removedCents: number;         // sum of removed statement rows
    readonly voucherNetCents: number;      // Σ over current + previousYear of (debit − credit) on 'Pankki' / 'Netto (siirtosaamisia vastaan)' lines
  }
  export interface BookkeepingRun { readonly files: readonly FileStatus[]; readonly result: BookkeepingResult | null; readonly notice: string | null }
  export function detectKind(header: readonly string[], s: BookkeepingSettings): FileKind;
  export function runBookkeeping(files: readonly InputFile[], settings: BookkeepingSettings, salesPoints: readonly SalesPoint[]): BookkeepingRun;
  ```

  Rules:
  - `detectKind`:
    - `statement` when every OP column matches; `report` when every MobilePay column except `Viesti` matches (so a report without `Viesti` still gets the download instructions from `parseReport`);
    - otherwise `unknown`, with the error "Tuntematon tiedosto. Odotettiin OP:n tiliotetta tai MobilePayn raporttia. Puuttuvat sarakkeet: …". The missing list comes from whichever kind matched more columns.
    - A thrown decode/parse error also gives `unknown` with "Tiedostoa ei voitu lukea CSV-tiedostona."
  - Files of kind `statement` beyond the first are not used: their `error` is "Vain yksi tiliote kerrallaan – poista toinen." (The UI asks before adding a second; this is the domain guard.)
  - Removed rows are all `mobilepay` rows, including `missing` ones.
  - **Gate** (spec, "Latauksen ehto"): `gate.open` only when `removedCents === voucherNetCents`. When it is closed:
    - `cleaned` is null;
    - `reasons` lists one Finnish message per `incomplete`, `missing`, `difference` and `check` match, using the texts from the spec;
    - if the sums still differ with no such match, `reasons` gets the generic message with both amounts.
  
  The UI never sees `cleaned` while the gate is closed.
  - `result` is null when there is no valid statement. `notice` is then "Lisää OP:n tiliote." (or "Lisää MobilePayn raportit." when there is a statement but no report).

- [ ] **Step 1: Write the failing end-to-end tests:**
  - `it('runs the whole flow on a month')`: statement + two report files (one combined file with `12345` and `23456`, one separate file for `34567`) → counts all `ok`, `removedRows` equals the MobilePay rows, and `readCsv(cleaned)` has no MobilePay rows and every other record identical.
  - `it('counts duplicates when the same report is dropped twice')`: `duplicates` equals the report's row count and the totals are unchanged. *(Review Focus 1)*
  - `it('marks a second statement as not used')`.
  - `it('reports unknown files without failing the run')`: an `.xlsx`-like random byte array, an empty file and a CSV with other columns → each is `unknown` with an error. *(Review Focus 2)*
  - `it('keeps the outgoing Vipps MobilePay payment in the cleaned statement')`: the Task 5 fixture row is still in `readCsv(cleaned)`.
  - `it('opens the gate only when removed rows equal the voucher net')`: in the full-month fixture, `removedCents === voucherNetCents` and the gate is open, with previous-year buckets included in a January fixture.
  - `it('closes the gate for a mid-period report start')`: `cleaned` is null and `reasons[0]` equals the incomplete message for that sales point and date.
  - `it('closes the gate for a missing report')`: the statement row `2000 12345 00130 09262` has no report → `reasons` contains exactly "Tiliotteella on myyntipaikan 12345 tilitys 30.9.2026, jota ei löydy raporteista. Lataa myyntipaikan 12345 raportti, joka kattaa tämän päivän."
  - `it('closes the gate for a difference')`: the reason text is exactly as specified in Task 8.
  - `it('falls back to the OP booking date when the pattern has no paiva group')`.
  - `it('keeps the gate open when the incomplete period is not on the statement')`.
  - `it('handles a statement without MobilePay rows')`: `removedRows` 0, counts zero, `cleaned` byte-identical to the input. *(Review Focus 3)*
  - `it('says what is missing')`: the notices as specified.
  - `it('flags a multi-month statement')`: `multiMonth` true.
- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping/index.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `runBookkeeping`.** Each file is wrapped in try/catch so one bad file never fails the run.
- [ ] **Step 4: Run** `npm run typecheck && npm test`. Expected: PASS.
- [ ] **Step 5: Commit:** "Add the bookkeeping orchestrator".

---

## Part C — UI

### Task 11: Bookkeeper's Helper view — intake, summary and cleaned statement

**Files:**
- Create:
  - `src/ui/bookkeeping/view.ts`, which owns state, drop zone, file list and summary
  - `src/ui/bookkeeping/results.ts`, which has stubs exported now and is filled in Task 13
- Modify:
  - `index.html`, which fills `#bookkeeping-view`:
    - `.page-head` "Kirjanpito", with one sentence on what to drop and the privacy line "Tiedostoja ei tallenneta. Ne unohdetaan, kun poistut tältä sivulta."
    - drop zone `#bk-drop` with an `<input type="file" multiple accept=".csv,text/csv">` button "Valitse tiedostot"
    - `#bk-files` list and `#bk-clear` "Tyhjennä"
    - `#bk-summary` panel and `#bk-results` container
  - `src/main.ts`: on route `bookkeeping` call `view.open()`; when leaving call `view.close()`
  - `src-tauri/tauri.conf.json`: `"dragDropEnabled": false` on the main window
  - `src/styles/components.css`: `.dropzone` (and its `is-over` state), `.file-list`, `.status` pills (`ok`/`warn`/`error`), each with an icon as well as colour

**Interfaces:**
- Consumes: `runBookkeeping`, `BookkeepingRun` (Task 10); `saveFile` (`src/services/platform.ts`); `toast`; `formatDate` (`src/domain/format.ts`); `formatCents` (Task 3).
- Produces:
  ```ts
  export interface BookkeepingView { open(): void; close(): void }
  export function createBookkeepingView(deps: { getSettings(): Settings }): BookkeepingView;
  ```
  `results.ts` exports `renderResults(container: HTMLElement, result: BookkeepingResult): void` (Task 13 fills it).

- [ ] **Step 1: Implement intake.**
  - `File.arrayBuffer()` → `InputFile`. Re-run `runBookkeeping` on every add or remove.
  - Dropping a second statement asks with `confirm('Korvataanko tiliote <vanha> tiedostolla <uusi>?')` and replaces on yes.
  - Each file row shows its name, a kind label ("OP:n tiliote" / "MobilePay-raportti" / "Tuntematon"), rows, the date range (`formatDate`) and, for reports, the sales points. An error shows in place of the details, with a link to `#/asetukset` when columns are missing. Each row has a remove button.
  - `close()` and "Tyhjennä" drop all state and empty the DOM.
- [ ] **Step 2: Implement the summary panel** (spec, "Yhteenveto"):
  - the statement month or range, with the multi-month note;
  - rows total / removed / kept;
  - counts per status (`incomplete` worded "odottaa laajempaa raporttia", not as an error);
  - `incompleteNotices` (neutral callout) and the "Vaatii toimenpiteen" list from `needsAction` (warning callout);
  - "K tilitystä ei tällä tiliotteella", "P päällekkäistä riviä ohitettu";
  - warnings for suspects, ledger errors, top-ups, unpaid rows, refunds and unknown types.
  
  Add the button "Lataa puhdistettu tiliote" with the caption "Poistettu N MobilePay-riviä, jäljellä M." It calls `saveFile(result.cleaned, { fileName: result.cleanedFileName, filter: { name: 'CSV-tiedosto', extensions: ['csv'] } })`.

  When `gate.open` is false:
  - the button is disabled;
  - an error callout directly above it, titled "Puhdistettua tiliotetta ja tositerivejä ei voi ladata:", lists `gate.reasons` verbatim, so the reason and the fix are in the same message;
  - the browser check includes a mid-period fixture to confirm this.
- [ ] **Step 3: Verify in the browser** with fixture files. Generate them with a throwaway script in the scratchpad that imports `fixtures.ts` via `npx tsx` (do not commit the files):
  - drag-and-drop and the picker both work;
  - unknown and second-statement flows behave as specified;
  - the cleaned file downloads and is byte-identical except the removed rows (`cmp`/`diff`);
  - leaving the route clears everything;
  - check light/dark and 390 px.
- [ ] **Step 4: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 5: Commit:** "Add the Bookkeeper's Helper view with file intake and summary".

### Task 12: Bookkeeping section in Settings

**Files:**
- Modify:
  - `index.html`: add `<details class="panel template-panel" id="bookkeeping-panel">` after the template panel, titled "Kirjanpito", with the description "Tunnistussäännöt ja sarakenimet. Muuta vain, jos MobilePayn tai OP:n tiedostot muuttuvat." It contains:
    - fields for every `BookkeepingSettings` key; the payer names are a `<textarea>` with one per line
    - "Palauta oletukset"
  - `src/ui/settings-view.ts`: read/fill these fields, show `bk:*` errors, and open the panel when it contains an error
  - `src/styles/components.css`: only if needed (two-column field grid)

**Interfaces:**
- Consumes: `DEFAULT_BOOKKEEPING`, `BookkeepingSettings` (Task 4). Error keys `bk:payerNames`, `bk:statementExplanation`, `bk:referencePattern`, `bk:type:<key>`, `bk:op:<key>`, `bk:mp:<key>`.

- [ ] **Step 1: Implement.** Labels are Finnish and match the spec table ("Maksajan nimet (yksi per rivi)", "Tiliotteen selitys", "Tilitysviitteen rakenne", "Poista välilyönnit", "Poista etunollat", "Rivityyppi: maksu" …, column fields grouped "OP:n tiliote" / "MobilePayn raportti"). Generate the field rows from the `OpColumns`/`MpColumns`/`MpTypes` keys with a Finnish label map so the markup stays short.
- [ ] **Step 2: Verify in the browser:**
  - Defaults show.
  - An invalid pattern blocks saving, opens the panel and focuses the field.
  - "Palauta oletukset" restores the defaults.
  - Export → import round-trips the section, and importing a version-1 file gives the defaults.
  - A changed type name takes effect in Bookkeeper's Helper.
- [ ] **Step 3: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 4: Commit:** "Edit bookkeeping rules and column names in Settings".

### Task 13: Results — reconciliation, totals, previous year, print

**Files:**
- Modify: `src/ui/bookkeeping/results.ts`, `src/styles/components.css`, `src/styles/print.css`

**Interfaces:**
- Consumes: `BookkeepingResult` (Task 10); `copyText` (`src/services/clipboard.ts`); `formatCents`, `centsForClipboard` (Task 3).

- [ ] **Step 1: Sales point cards** ("Summat myyntipaikoittain"). One `.panel` per `current` entry:
  - `.kv` rows: Myynti brutto, Hyvitykset, Palkkiot, Muut rivit, Netto, and the settlement count;
  - while `gate.open` is false, the "Tositerivit" table and every copy button are replaced by a short callout: "Tositerivejä ei voi ladata – katso syy yhteenvedosta." The totals and the reconciliation stay visible;
  - otherwise a "Tositerivit" table (Selite, Debet, Kredit) from `voucher`, with a totals row showing that debit = credit; `chooseAccount` lines show the hint "valitse tili Kitsaassa"; `needsAction` lines get a warning icon and the text;
  - a reference table (Viite, Brutto, Maksuja) when `references` is non-null;
  - an "Ilman viitettä" row with a `<details>` list of `date · amount · message`;
  - a refunds list.
  
  Every amount has a copy button that copies `centsForClipboard` and toasts "Kopioitu".
- [ ] **Step 2: Previous year section.** When `previousYear` is non-empty, render the same cards under the heading "Edellisen vuoden myynnit (siirtosaamiset)", with one sentence explaining that these are excluded from the month. Add a reconciliation line: current net + previous-year net = the statement's MobilePay total.
- [ ] **Step 3: Reconciliation table** (`.table`), one row per match:
  - columns: OP kirjauspäivä, Myyntipaikka, Jakso (first–last date), Tiliote, Raportti, Ero, Tila;
  - the Tila column is a status pill with icon and text ("Täsmää", "Ero", "Tarkistettava", "Ei raportissa", and the neutral, non-red "Raportti alkaa kesken");
  - `incompleteNotices` and `needsAction` show in the summary panel (Task 11) as their own callouts: neutral for incomplete, warning for needs action;
  - notes go under the row.
  
  Below the table:
  - collapsible "Ei tällä tiliotteella" (sales point, period, net);
  - "Tilittämättä" (the `unpaid` periods with their figures);
  - the "Muut rivit" lines in the sales point cards (top-up, credit note, correction, unknown types, each with its amount);
  - "Tunnistamattomat rivit" (suspects) with the spec's text.
- [ ] **Step 4: Print.** Add `@media print` rules:
  - Hide the intake, buttons and the `.bk-private` elements (no-reference messages).
  - Expand the details.
  - Keep the summary, cards and table.
  
  Add a "Tulosta" button in the summary panel.
- [ ] **Step 5: Verify in the browser** with the fixture files from Task 11, plus one cross-year weekly fixture, one with a negative-saldo day and top-up, and one report without `Viesti`:
  - every number matches the domain test expectations;
  - copy gives `1234,50`;
  - the print preview contains no messages or names;
  - check light/dark and 390 px.
- [ ] **Step 6: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 7: Commit:** "Show reconciliation, totals and previous-year sales".

### Task 14: Desktop check and docs

**Files:**
- Modify:
  - `README.md`: a "Bookkeeper's Helper" section: what to export from OP and MobilePay (any range that covers the month, one combined or several files), what it produces, and the privacy note; the settings section mentions Kirjanpito
  - `.github/workflows/release.yml`: one line in the release body about the two tools

- [ ] **Step 1: Run** `npx tauri build --bundles app`. Open the built app and check:
  - the menu shows;
  - drag-and-drop of fixture files works (not hijacked by Tauri);
  - the cleaned statement saves through the dialog;
  - the MobilePay link test still opens the browser.
- [ ] **Step 2: Update the docs.**
- [ ] **Step 3: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 4: Commit:** "Document Bookkeeper's Helper".

Release, repo rename and deleting the old draft are **not** part of this plan. They need the user's explicit go-ahead at the end.

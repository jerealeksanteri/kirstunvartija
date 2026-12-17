# The Taxman Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a third tool, The Taxman (`#/perinta`). It matches MS Forms registrations against MobilePay and OP payments per event (an event is a vakioviite), lists who paid and who must be chased, and copies BCC lists and reminder texts.

**Architecture:**
- **Pure domain code in `src/domain/taxman/`.** It reads the payment files with Bookkeeper's Helper's existing `readCsv`, `detectKind`, `parseStatement` and `parseReport`. The extra columns come from the same `CsvTable` records, by index. `src/domain/bookkeeping/` is not modified.
- **Persistent state:** manual decisions and per-event mappings live in `localStorage` under `mph-taxman-v1`. Non-personal settings join the settings file (version 3).
- **The UI in `src/ui/taxman/`** only renders the `TaxmanRun` returned by `runTaxman`.

**Tech Stack:** Vite 8, TypeScript (strict, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`), Vitest (node environment), Tauri 2. One new dependency: `fflate` pinned to `0.8.3`.

**Spec:** `docs/superpowers/specs/2026-12-17-the-taxman-design.md`. Every section reference below (§) points to it. Read the spec's "Hyväksynnän tarkennukset" and "Vahvistetut lähtöoletukset" sections first.

## Global Constraints

- **Commits:** plain sentence-style messages ("Add the Forms XLSX reader"). No `feat:` prefixes and no trailers (no `Co-Authored-By`, no "Generated with"). Never override the author.
- **Checks at every commit:** `npm run typecheck && npm test && npm run build`.
- **No real data:** sales points `12345` / `23456` / `34567`, names such as "Testi Asiakas" and "Matti Meikäläinen", e-mails `@example.com`, test IBAN `FI21 1234 5600 0007 85`.
  - Real files (Tasks 2b, 7 step 5 and 17: Forms exports, reports, statements, maksukilke) are never committed. Their contents never appear in the repo, tests, commit messages or the plan. Scripts that read them print counts or structure only.
- **Money:** integer cents. A saved link's `amount` is euros (`number`), so it is converted with `Math.round(amount * 100)`.
- **Domain:**
  - No DOM, `localStorage` or clock. "Today" is an ISO `string` parameter.
  - New ids are injected as a `() => string` parameter.
  - `DOMParser` is not available (node tests).
- **Bookkeeper's Helper:** no file under `src/domain/bookkeeping/` changes. The one allowed exception is adding an `export`.
  - `git diff --stat main -- src/domain/bookkeeping` must show nothing else.
  - All existing tests pass unmodified.
- **Privacy:**
  - Only manual decisions and per-event mappings are persisted.
  - Mapping templates contain headers and roles only.
  - Decisions are never written to the settings file.
  - Names, e-mails, messages and example values carry `.bk-private`.
  - Nothing goes to the console.
- **Copy:** user-facing text is Finnish and quoted verbatim from the spec where the spec gives it. Every new message is explained in `docs/kayttoohje.md` and gets a fragment in `MESSAGES` (Task 16).
- **UI:**
  - Reuse classes from `src/styles/components.css` and sprite icons. Colours only from `tokens.css`. Check the layout at 390 px.
  - Build with `el()` from `ui/dom.ts`, never `innerHTML`.
  - Downloads and links go through `services/platform.ts`.
- **Determinism:** every list is sorted with a stable, total key (date, then amount, then id) before matching. The same input in any file order gives the same result.

## Review Focus

1. **An OP payer written "MEIKÄLÄINEN MATTI JUHANI" against the registration "Matti Meikalainen".** Upper case, surname first, a middle name and a missing umlaut must still be `certain` → test in Task 3.
2. **A Forms CSV that was saved from Excel (Windows-1252, `;`-separated).** It must read like the XLSX → test in Task 7.
3. **An XLSX whose sheet has trailing styled but empty rows, or two columns with the same header.** Empty rows are dropped, and duplicate headers get ` (2)` → tests in Task 2.
4. **A corrupted or hand-edited `mph-taxman-v1`, or unavailable storage.** The app opens with an empty state and no exception → test in Task 8.
5. **A link amount such as 19.9 (euros, float).** It becomes exactly 1990 cents in prices and in every sum → test in Task 5.

---

### Task 1: Saved links get `id`, `start` and `status`

**Files:**
- Create: `src/domain/saved-link.ts`, `src/domain/saved-link.test.ts`
- Modify: `src/services/storage.ts` (re-export the type, use the domain functions), `src/main.ts` (saving keeps `id`/`status`, stores migrated list), `src/ui/payment-form.ts`, `src/ui/saved-list.ts`, `index.html` (start-date field, two columns)

**Interfaces:**
- Produces:
  ```ts
  // src/domain/saved-link.ts
  export type LinkStatus = 'unchecked' | 'checked';
  export interface SavedLink extends Payment { readonly savedAt: number; readonly id: string; readonly start: string; readonly status: LinkStatus; }
  export function normaliseSavedLink(item: unknown, newId: () => string): { link: SavedLink; migrated: boolean } | null;
  export function checkStart(start: string, due: string): string | null; // error text or null
  export function withSaved(list: readonly SavedLink[], payment: Payment, start: string, now: number, today: string, newId: () => string): SavedLink[];
  export function setStatus(list: readonly SavedLink[], ids: ReadonlySet<string>, status: LinkStatus): SavedLink[];
  ```
  `services/storage.ts` keeps `loadSavedLinks()` (persists right away when any item `migrated`), `storeSavedLinks`, `isSameLink`, and re-exports `SavedLink`.

- [ ] **Step 1: Write the failing tests** in `saved-link.test.ts`:
  - `migrates an old link`: `{ url, phone:'12345', amount:15, reference:'1834', event:'Pikkujoulut', due:'2026-11-30', lock:true, savedAt: Date.UTC(2026,9,1) }` with `newId = () => 'abc'` → `link.id === 'abc'`, `link.start === '2026-10-01'`, `link.status === 'unchecked'`, `migrated === true`.
  - `start falls back to the due date`: when `savedAt` is missing, `start === due`. When `savedAt` is after `due`, `start === due`. With neither, `start === ''`.
  - `keeps a stored id, start and status`: `migrated === false`.
  - `rejects malformed items`: same rules as today's `normalise` (url, phone, amount required).
  - `checkStart('2026-12-01','2026-11-30')` → `'Aloituspäivä ei voi olla eräpäivän jälkeen.'`. Same day → `null`. Empty `due` → `null`.
  - `re-saving the same link keeps id and status`: `withSaved` on a list holding a `checked` link with `isSameLink` → one item with the same `id`, status `checked`, the new `start`, moved to the front.
  - `a new link gets a new id`: an empty `start` gives `today`.
  - `setStatus only touches the given ids`.
- [ ] **Step 2: Run** `npx vitest run src/domain/saved-link.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `saved-link.ts`. Date from `savedAt` uses the local calendar date (`toIsoDate(new Date(savedAt))` from `domain/format.ts`). Move `isSameLink`'s logic unchanged, and let `storage.ts` re-export it.
- [ ] **Step 4: Run** `npx vitest run src/domain/saved-link.test.ts`. Expected: PASS.
- [ ] **Step 5: Wire the UI.**
  - The form gets an optional date input `#start` with the label "Maksuohjeen aloituspäivä" and the hint "Tyhjä = tallennuspäivä". Its field error is `#start-error`.
  - "Tallenna linkki" is refused with the `checkStart` error shown under the field.
  - `load()` fills `#start`.
  - The saved list gets the columns "Aloitus" (`formatDate(start)`) and "Tila". "Tila" shows `pill('ok','check','Tarkistettu')` for `checked` and is empty otherwise; build it with the same markup as Bookkeeper's Helper's `status status--ok`.
  - `main.ts` uses `withSaved(saved, payment, form.read().start, Date.now(), toIsoDate(new Date()), newId)`.
  - `PaymentDraft` is not changed. Read `start` through a new `PaymentFormView.readStart(): string`.
- [ ] **Step 6: Check in the app** (`npm run dev`): save, re-save, open and delete a link. An old `mph-saved-links-v1` entry (paste one without `id` in devtools) gets an id that survives a reload.
- [ ] **Step 7: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 8: Commit:** "Give saved links an id, a start date and a checked status".

### Task 2: The Forms XLSX reader

**Files:**
- Modify: `package.json`, `package-lock.json` (`"fflate": "0.8.3"` in `dependencies`, exact)
- Create: `src/domain/taxman/xlsx.ts`, `src/domain/taxman/xlsx.test.ts`, `src/domain/taxman/fixtures.ts` (the `formsXlsx` builder only, for now)

**Interfaces:**
- Produces:
  ```ts
  // xlsx.ts
  export interface Sheet { readonly header: readonly string[]; readonly rows: readonly (readonly string[])[]; }
  export class XlsxError extends Error {}
  export function isZip(bytes: Uint8Array): boolean;          // starts with 'PK\x03\x04'
  export function readXlsx(bytes: Uint8Array): Sheet;          // throws XlsxError
  // fixtures.ts
  export function formsXlsx(header: string[], rows: string[][], opts?: { inlineStrings?: boolean; richText?: boolean; numbers?: Record<string, number>; emptyTrailingRows?: number; sheetPath?: string }): Uint8Array;
  ```
  - `header` cells are trimmed. Duplicate headers get ` (2)`, ` (3)`.
  - `rows` are padded to the header length.
  - Fully empty rows are dropped.

- [ ] **Step 1:** `npm install --save-exact fflate@0.8.3`. Check `package.json` reads `"fflate": "0.8.3"`.
- [ ] **Step 2: Write the failing tests** in `xlsx.test.ts`, with files built by `formsXlsx` (fflate `zipSync` writes `[Content_Types].xml`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/sharedStrings.xml`, `xl/worksheets/sheet1.xml`):
  - `reads shared strings`: header `['ID','Sähköposti','Nimi']` and one row → the same strings.
  - `reads inline strings and rich text runs`, skipping `<rPh>`.
  - `decodes entities`: `&amp; &lt; &#228; &#xE4;` → `& < ä ä`.
  - `places cells by reference`: a row with only `A2` and `C2` → `['x','','z']`.
  - `numbers stay as written`: `46336.5` → `'46336.5'`.
  - `follows the workbook relationship to the first sheet`: `sheetPath: 'xl/worksheets/data.xml'`.
  - `drops empty trailing rows` (`emptyTrailingRows: 3`), and `suffixes duplicate headers`.
  - `refuses a non-zip`: `readXlsx(new TextEncoder().encode('a;b'))` throws `XlsxError`. `isZip` is false for it and true for an xlsx.
- [ ] **Step 3: Run** `npx vitest run src/domain/taxman/xlsx.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implement** `readXlsx`.
  - `unzipSync` from `fflate`. Decode the XML as UTF-8.
  - Write a small tag scanner with regexes over the XML text: `<c r=… t=…>`, `<v>`, `<is>`, `<si>`, `<t>`, `<r>`. No DOM.
  - Column letters → index (`A`=0, `AA`=26).
  - Booleans: `t="b"` → `'TRUE'`/`'FALSE'`.
  - A missing part → `XlsxError`.
- [ ] **Step 5: Run** the test file. Expected: PASS. Then `npm run build` and check that the bundle grew by only a few kB (`ls -l dist/assets/*.js` before and after).
- [ ] **Step 6: Commit:** "Add a small XLSX reader for Forms exports on top of fflate".

### Task 2b: Check the XLSX reader against a real Forms export (local, nothing committed)

**Files:** none committed. The script lives in the session scratchpad.

- [ ] **Step 1:** Ask the user for the path of one or more real Forms exports (`.xlsx`) outside the repository. Ideally include one with TUNI login and one anonymous form, if available.
- [ ] **Step 2:** Write a throwaway script in the scratchpad (`xlsx-structure.ts`) that imports `readXlsx` from `src/domain/taxman/xlsx.ts`. It prints **only counts and structure:** the number of columns, the number of data rows, how many cells in each column (by column number) are non-empty, and whether login columns were detected. Never print header texts or cell values (user ruling 18.12.2026).
  - Never print cell values.
  - Header texts and answer options are file content: never print them (user ruling 18.12.2026).
  - Run: `npx tsx <scratchpad>/xlsx-structure.ts <path>`.
- [ ] **Step 3:** If the reader throws, misplaces cells or misses rows, reproduce the structure with an invented-data test in `xlsx.test.ts` (same element types, same layout, invented strings). Fix, commit ("Read <what> in Forms XLSX exports"), and re-run Step 2.
- [ ] **Step 4:** Report to the user: the reader works, plus the structural findings (column count, which login columns exist). No values. Keep the header list in the conversation for Task 7's suggestions and for Task 17.

### Task 3: Name normalisation, tiers and reference extraction

**Files:**
- Create: `src/domain/taxman/names.ts`, `names.test.ts`, `references.ts`, `references.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // names.ts
  export type Tier = 'certain' | 'likely' | 'weak' | 'none';
  export const TIER_RANK: Readonly<Record<Tier, number>>; // certain 3, likely 2, weak 1, none 0
  export function nameWords(raw: string): string[];        // unique, sorted
  export function compareNames(registrant: readonly string[], payer: readonly string[]): Tier;
  export function bestTier(registrantSources: readonly (readonly string[])[], payerSources: readonly (readonly string[])[]): Tier;
  // references.ts
  export function normaliseRef(ref: string): string;        // digits only, leading zeros removed
  export function findReferences(text: string, known: ReadonlySet<string>): string[]; // known holds normaliseRef values; result sorted, unique
  ```
  The tier rules are in §4 "Varmuustasot", verbatim:
  - **certain:** ≥ 2 registrant words, all in the payer's words;
  - **likely:** ≥ 2 words, all but one exact, and that one is Levenshtein 1 (word ≥ 4 chars) or a prefix either way (≥ 3 chars);
  - **weak:** ≥ 1 registrant word of ≥ 3 chars in the payer's words;
  - **none:** otherwise.

- [ ] **Step 1: Write the failing tests:**
  - `nameWords('  Anna-Liisa  VIRTANEN, ')` → `['anna','liisa','virtanen']`. `nameWords('Åsa Öhman-Ärje')` → `['arje','asa','ohman']`. Digits and punctuation split words.
  - **Review Focus 1:** `compareNames(nameWords('Matti Meikalainen'), nameWords('MEIKÄLÄINEN MATTI JUHANI'))` → `'certain'`.
  - `likely`:
    - `Jere Testinen` vs `Jeremias Testinen`;
    - `Matti Meikäläinen` vs `Mati Meikäläinen` (one edit);
    - not `likely` when two words differ.
  - `weak`: `Liisa Virtanen` vs `Pekka Virtanen`.
  - `none`: `Liisa Virtanen` vs `Testi Asiakas`.
  - `a single-word name is never certain`: `['matti']` vs `['matti','meikalainen']` → `'weak'`.
  - `bestTier` picks the best pair over the sources.
  - `findReferences(text, new Set(['1834','1847']))`:
    - `'1834'`, `'18 34'`, `'1834 Matti Meikäläinen'`, `'Matti 1834'`, `'1834Matti'`, `'1834 2026'`, `'00001834'` → `['1834']`;
    - `'118340'` → `[]`;
    - `'1834 ja 1847'` → `['1834','1847']`;
    - `'12345'` (unknown) → `[]`.
- [ ] **Step 2: Run** `npx vitest run src/domain/taxman/names.test.ts src/domain/taxman/references.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Folding: `toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')`, then `/[^a-z]+/` as the word separator.
  - `findReferences`: match `/\d+(?:[  ]\d+)*/g`, split each run into groups, try every contiguous slice joined, then apply `normaliseRef`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit:** "Add name comparison and reference extraction for The Taxman".

### Task 4: The Taxman settings and settings file version 3

**Files:**
- Create: `src/domain/taxman/settings.ts`, `settings.test.ts`
- Modify: `src/domain/settings.ts` (add `taxman`, `version: 3`), `src/domain/settings.test.ts` (new cases only; existing assertions unchanged unless they pin `version: 2`; update that one literal to `3`)

**Interfaces:**
- Produces:
  ```ts
  export type Role = 'ignore' | 'email' | 'name1' | 'name2' | 'name3' | 'price' | 'payerName' | 'id';
  export interface MappingTemplate { readonly name: string; readonly roles: Readonly<Record<string, Role>>; } // header → role (not 'ignore')
  export interface TaxmanSettings {
    readonly salesPoint: string;            // short number, '' only when there are no sales points
    readonly customerNameColumn: string;    // 'Asiakkaan nimi'
    readonly paymentIdColumn: string;       // 'PSP-viite'
    readonly reminderTemplate: string | null;   // null = DEFAULT_REMINDER
    readonly collectionTemplate: string | null; // null = DEFAULT_COLLECTION
    readonly mappingTemplates: readonly MappingTemplate[];
  }
  export const DEFAULT_REMINDER: string; export const DEFAULT_COLLECTION: string;
  export function defaultTaxman(salesPoints: readonly SalesPoint[]): TaxmanSettings;
  export function effectiveSalesPoint(tx: TaxmanSettings, salesPoints: readonly SalesPoint[]): { value: string; replaced: boolean };
  export function salesPointNotice(tx: TaxmanSettings, salesPoints: readonly SalesPoint[]): string | null;
  export function parseTaxman(data: unknown, salesPoints: readonly SalesPoint[]): TaxmanSettings;
  export function validateTaxman(d: TaxmanSettings, salesPoints: readonly SalesPoint[]): { settings: TaxmanSettings | null; errors: Record<string, string> }; // keys 'tx:customerNameColumn', 'tx:paymentIdColumn'
  // Settings gains: readonly taxman: TaxmanSettings
  ```
  - **Default sales point:** the first whose label lower-cased contains `tapahtum`, otherwise the first, otherwise `''`.
  - **A stored sales point that is no longer in the list:**
    - `parseTaxman` and `validateTaxman` keep the stored value as it is. They do not error and do not rewrite it, so the replacement stays visible.
    - Every consumer (Tasks 12, 13, 16) uses `effectiveSalesPoint`, which returns the default with `replaced: true`.
    - `salesPointNotice` returns, when replaced: `Tapahtumamyynnin myyntipaikkaa ei enää löydy myyntipaikoista, joten tilalle on valittu <label> (<number>). Tarkista valinta ja tallenna.` Otherwise it returns `null`. With no sales points at all it returns `Lisää myyntipaikka, niin The Taxman tietää, mistä tapahtumamaksut tulevat.`
    - Saving from the form writes the selected value, which clears the notice.
    - `Valitse tapahtumamyynnin myyntipaikka.` from §7 is dropped, because the select always has a value.
  - **Templates:** write `DEFAULT_REMINDER` and `DEFAULT_COLLECTION` from the drafts in §7, Finnish then `---` then English, with `[ {nimi}]` around the greeting name. A template equal to the default (trimmed) is stored as `null`, like `template` today.

- [ ] **Step 1: Write the failing tests:**
  - `defaults`: sales points `[{label:'Kioski',number:'23456'},{label:'Tapahtumat',number:'12345'}]` → `salesPoint === '12345'`. With no "tapahtum" label, the first. With none, `''`.
  - `parseTaxman` is tolerant field by field:
    - non-string → default;
    - a template list entry without a name or with a non-object `roles` is dropped;
    - an unknown role → dropped;
    - an unknown sales point is kept as stored.
  - `effectiveSalesPoint`:
    - stored `'34567'` with the sales points 12345 Tapahtumat and 23456 Kioski → `{ value: '12345', replaced: true }`;
    - stored `'23456'` → `{ value: '23456', replaced: false }`.
  - `salesPointNotice`: the exact replaced text with `Tapahtumat (12345)`, `null` when not replaced, and the no-sales-points text.
  - `validateSettings` keeps an unknown stored sales point unchanged (no error).
  - `validateTaxman`: blank column names give `'Anna sarakkeen nimi.'`.
  - In `src/domain/settings.test.ts`:
    - `exports version 3 with taxman`;
    - `imports a version 2 file`: the existing v2 fixture gets `defaultTaxman`, and bookkeeping is unchanged;
    - `imports a version 1 file` (existing) also gets `taxman`;
    - `round-trips mapping templates`;
    - `the settings file has no decisions`: `JSON.stringify(toSettingsFile(s))` contains no `decisions` key.
- [ ] **Step 2: Run** `npx vitest run src/domain/taxman/settings.test.ts src/domain/settings.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `parseSettings` calls `parseTaxman(o.taxman, salesPoints)`.
  - `validateSettings` validates it after the sales points and merges the errors.
  - `toSettingsFile` writes `version: 3`.
  - `emptySettings` uses `defaultTaxman([])`.
- [ ] **Step 4: Run** `npm run typecheck && npm test`. Expected: PASS, and every existing Bookkeeper's Helper test is untouched.
- [ ] **Step 5: Commit:** "Add The Taxman settings and write settings files as version 3".

### Task 5: Events from saved links

**Files:**
- Create: `src/domain/taxman/events.ts`, `events.test.ts`

**Interfaces:**
- Consumes: `SavedLink` (Task 1), `normaliseRef` (Task 3).
- Produces:
  ```ts
  export interface TaxEvent {
    readonly reference: string;              // normaliseRef
    readonly name: string;
    readonly pricesCents: readonly number[];  // distinct, ascending
    readonly start: string; readonly due: string;   // ISO; due '' when no link has one
    readonly salesPoints: readonly string[];  // distinct phones, sorted
    readonly linkIds: readonly string[];
    readonly linkUrl: string | null;          // newest link's url when exactly one price, else null
    readonly status: 'unchecked' | 'checked';
    readonly warnings: readonly string[];
    readonly selectable: boolean;
    readonly blockedReason: string | null;
  }
  export interface UngroupedLink { readonly linkId: string; readonly name: string; readonly reason: string; }
  export function groupEvents(links: readonly SavedLink[], today: string): { events: TaxEvent[]; ungrouped: UngroupedLink[] };
  export function downloadRange(selected: readonly TaxEvent[], today: string): { from: string; to: string };
  export function knownReferences(links: readonly SavedLink[]): Set<string>;
  ```
  Copy (§1, §2):
  - `Saman viitteen linkeillä on eri tapahtumanimiä: <a>, <b>.`
  - `Saman viitteen linkeillä on eri eräpäiviä – käytetään myöhäisintä.`
  - `Ei vakioviitettä – ei voi tarkistaa.`
  - `Ei eräpäivää – lisää eräpäivä Link Generatorissa.`
  - `Eräpäivä ei ole vielä mennyt.`
  - Checked events are not selectable and have `blockedReason = null`.
  - Order: due ascending, then reference.

- [ ] **Step 1: Write the failing tests:**
  - `groups links by reference`: two links with `1834`, 15 € and 20 €, starts `2026-11-01` and `2026-11-05`, dues `2026-11-30` and `2026-11-28` → one event, `pricesCents [1500,2000]`, `start '2026-11-01'`, `due '2026-11-30'`, the due-date warning, `linkUrl null`.
  - **Review Focus 5:** a link of `19.9` → `pricesCents [1990]`, and `linkUrl` is its url.
  - `name is the most common event name; a tie takes the newest link`, plus the name warning.
  - `links without a reference are ungrouped` with the reason. `a reference without any due date is not selectable` with its reason.
  - `selectable only when due < today`: `today = '2026-11-30'`, `due = '2026-11-30'` → not selectable, `'Eräpäivä ei ole vielä mennyt.'`. `today = '2026-12-01'` → selectable.
  - `status is checked only when every link is checked`.
  - `downloadRange`: the earliest start of the selected events up to `today`.
- [ ] **Step 2: Run** `npx vitest run src/domain/taxman/events.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit:** "Group saved links into events by reference".

### Task 6: Payments from the OP statement and the MobilePay report

**Files:**
- Create: `src/domain/taxman/payments.ts`, `payments.test.ts`, `src/domain/taxman/hash.ts` (FNV-1a, tested in `payments.test.ts`)
- Modify: `src/domain/taxman/fixtures.ts` (add `taxOpCsv`)

**Interfaces:**
- Consumes: `readCsv`, `detectKind`, `parseStatement`, `parseReport`, `InputFile` from `src/domain/bookkeeping/*`. The Bookkeeper's Helper fixture `mpCsv` (its `MpRow` already has `name`, `pspRef` and `message`).
- Produces:
  ```ts
  export interface TaxPayment {
    readonly id: string;                   // 'op:<archive>' | 'mp:sale:<psp>' | 'mp:refund:<psp>' | 'op#<hash>' | 'mp#<hash>'
    readonly channel: 'mobilepay' | 'transfer';
    readonly kind: 'payment' | 'refund';
    readonly date: string;                 // ISO
    readonly amountCents: number;          // refunds negative
    readonly payerName: string;
    readonly texts: readonly string[];     // MP [Viesti]; OP [Viite, Viesti]
    readonly salesPoint: string | null;
  }
  export interface PaymentFileStatus {
    readonly name: string; readonly kind: 'statement' | 'report' | 'unknown'; readonly ok: boolean;
    readonly rows: number; readonly from: string | null; readonly to: string | null;
    readonly error: string | null; readonly coverageNote: string | null;
  }
  export interface PaymentRead {
    readonly files: readonly PaymentFileStatus[]; readonly payments: readonly TaxPayment[];
    readonly duplicates: number; readonly unknownTypeRows: number;
    readonly hasStatement: boolean; readonly hasReport: boolean;
  }
  export function readPaymentFiles(files: readonly InputFile[], bk: BookkeepingSettings, tx: TaxmanSettings, range: { from: string; to: string }): PaymentRead;
  export function fnv1a(text: string): string; // 8 hex chars
  // fixtures.ts
  export interface TaxOpRow { date: string; amount: string; payer?: string; ref?: string; message?: string; archive: string; explanation?: string }
  export function taxOpCsv(rows: TaxOpRow[]): Uint8Array; // same 10 columns as bookkeeping opCsv, but the caller sets Arkistointitunnus
  ```
  Rules (§2 "Tiedostojen jäsennys", §4 "Mitkä rivit ovat maksuja"):
  - Parse with Bookkeeper's Helper's parsers, then zip `rows[i]` with `table.records[i]`.
  - **OP:** keep `amountCents > 0 && kind === 'other'`. Extra columns by `matchColumns` on `opColumns.payer`, `opColumns.message`, `opColumns.archiveId`.
  - **MP:** keep `type === 'sale'` (payment) and `'refund'`. Count `'unknown'` rows. The extra columns `tx.customerNameColumn` and `tx.paymentIdColumn` are matched with `matchColumns`. If one is missing, the file is not used and the error is `Raportista puuttuu sarake <nimi>, jota The Taxman tarvitsee. Lataa raportti uudelleen ja valitse latauksessa Henkilökohtaiset tiedot.`
  - **Missing ids:** `op#` + `fnv1a(date|amount|reference|message|payer)`, `mp#` + `fnv1a(ReportRow.key)`.
  - **De-duplication:** by id across all files, first occurrence kept, `duplicates` counted.
  - **Files:** several statements are allowed. Unknown files and parse errors reuse Bookkeeper's Helper's messages.
  - **Coverage note** when the file's first date is more than 7 days after `range.from`, or its last date more than 7 days before `range.to`: `Tiedoston rivit kattavat vain ajan <d.m.yyyy>–<d.m.yyyy> – tarkista, että latasit koko aikavälin.`

- [ ] **Step 1: Write the failing tests:**
  - `reads incoming OP payments with payer, message and archive id`.
  - `skips outgoing rows and MobilePay payouts`: use `mobilePayRef` from the Bookkeeper's Helper fixtures with payer `VIPPS MOBILEPAY AS,` and explanation `VIITESIIRTO`.
  - `the record index matches the parsed row`: a statement whose quoted `Viesti` contains a line break still pairs each row with its own archive id.
  - `reads MobilePay sales and refunds`, `ignores fees, payouts, top-ups, credit notes and corrections`, `counts unknown types`.
  - `ids`: `mp:sale:<psp>`, `mp:refund:<psp>`, `op:<archive>`. A blank PSP gives `mp#` + 8 hex, stable across calls.
  - `de-duplicates overlapping reports and statements`: two `taxOpCsv` files sharing one archive id → one payment, `duplicates 1`.
  - `refuses a report without the customer name column`, with the exact message (use `mpCsv(..., { omit: ['Asiakkaan nimi'] })`).
  - `coverage note`.
  - `fnv1a('')` is `'811c9dc5'`.
- [ ] **Step 2: Run** `npx vitest run src/domain/taxman/payments.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `git diff --stat main -- src/domain/bookkeeping`. Expected: PASS and an empty diff.
- [ ] **Step 5: Commit:** "Read event payments from OP statements and MobilePay reports".

### Task 7: Registrations and field mapping

**Files:**
- Create: `src/domain/taxman/mapping.ts`, `mapping.test.ts`, `src/domain/taxman/registrations.ts`, `registrations.test.ts`
- Modify: `src/domain/taxman/fixtures.ts` (add `formsCsv(header, rows, { encoding, delimiter })`)

**Interfaces:**
- Consumes: `Sheet`, `readXlsx`, `isZip` (Task 2); `nameWords` (Task 3); `Role`, `MappingTemplate` (Task 4); `TaxEvent` (Task 5); `readCsv`.
- Produces:
  ```ts
  // mapping.ts
  export interface FormMapping {
    readonly roles: Readonly<Record<string, Role>>;                              // header → role
    readonly prices: Readonly<Record<string, Readonly<Record<string, number | null>>>>; // price header → value → cents
  }
  export interface ColumnPreview { readonly header: string; readonly examples: readonly string[]; readonly login: boolean; }
  export function previewColumns(sheet: Sheet): ColumnPreview[];      // first 3 non-empty values
  export function suggestMapping(sheet: Sheet, event: TaxEvent, templates: readonly MappingTemplate[]): { mapping: FormMapping; templateName: string | null; notes: string[] };
  export function suggestPrices(values: readonly string[], pricesCents: readonly number[]): Record<string, number | null>;
  export function templateFrom(name: string, mapping: FormMapping): MappingTemplate;
  // registrations.ts
  export function readRegistrationTable(fileName: string, bytes: Uint8Array): { ok: true; sheet: Sheet } | { ok: false; error: string };
  export interface Registrant {
    readonly id: string; readonly row: number;            // row = 2-based spreadsheet row
    readonly displayName: string; readonly email: string; // email '' when none
    readonly nameSources: readonly (readonly string[])[]; // nameWords per non-empty source, name1..name3
    readonly payerSources: readonly (readonly string[])[];// from 'payerName'
    readonly expectedCents: number | null;
  }
  export function buildRegistrants(sheet: Sheet, mapping: FormMapping, event: TaxEvent):
    { ready: true; registrants: Registrant[]; warnings: string[] } | { ready: false; reason: string };
  ```
  Rules (§3, §4 "Ilmoittautuneen tunniste"):
  - **Header suggestions:** case- and accent-insensitive substring matches.
    - name: `nimi`, `name`, `etunimi`, `first`, `sukunimi`, `last`, `surname`;
    - email: `sähköposti`, `email`, `e-mail`;
    - id: exactly `id` or `tunnus`;
    - ignore: `aloitusaika`, `start time`, `valmistumisaika`, `completion time`, `viimeksi muokattu`, `last modified`.
  - **Login columns:** the header `Sähköposti`/`Email` and `Nimi`/`Name` directly after the time columns are login columns. The login name → `name1`, other name columns → `name2`.
  - **Price column:** a column whose values contain a euro amount equal to an event price is suggested as `price`, but only when the event has ≥ 2 prices.
  - **Template:** the stored per-event mapping wins (the caller passes it instead of calling `suggestMapping`). Otherwise the template whose headers all exist and that has the most headers is used, with the note `Käytetään pohjaa "<nimi>".`
  - **Anonymous note** when the login columns are missing or > 50 % of the e-mails are `anonymous`: `Lomake ei vaadi kirjautumista – nimet otetaan lomakkeen kentistä, eikä sähköpostia ole kaikilla.`
  - **`suggestPrices`:** parse euro amounts (`15`, `15,00`, `15 €`, `15.00€`) inside the value. The value gets the cents when they equal one of `pricesCents`. Otherwise `null`. The empty value → `0`.
  - **Not ready** without any `name*` role: `Valitse sarakkeille roolit, niin maksut tarkistetaan.` The same reason applies with ≥ 2 prices and no `price` role.
  - **Expected sum:** one price → that price. Otherwise the sum over the price columns. Any `null` → `expectedCents null` plus the warning `Hintaluokalle "<arvo>" ei ole annettu summaa.` (once per value).
  - **Sum outside the prices:** a sum that is not in `pricesCents` gives `Odotettu summa <x> € ei ole yksikään tapahtuman linkkien hinnoista.` (once per sum).
  - **Row warnings:** `Ilmoittautuneella ei ole nimeä. (rivi <n>)`, and `Sama sähköposti on ilmoittautunut useammin kuin kerran. (<email>)`.
  - **Email:** the first non-empty `email` column value that is not `anonymous`, lower-cased.
  - **Id:** email, else `id:<value>`, else `nimi:<nameWords(source1).join(' ')>`. Repeats get `#2`, `#3`.
  - **displayName:** the first non-empty name source, as written (columns joined with a space in sheet order).
  - **Reading:** `readRegistrationTable` uses `readXlsx` for zips and `readCsv` otherwise. An `XlsxError`, a non-zip `.xls` or an empty table gives `Ilmoittautumistiedostoa ei voitu lukea. Tallenna se Excel-muodossa (.xlsx) tai CSV:nä.` Duplicate CSV headers are suffixed like the XLSX ones.

- [ ] **Step 1: Write the failing tests** (`mapping.test.ts`, `registrations.test.ts`):
  - `suggests login columns and form name columns`: header `['ID','Aloitusaika','Valmistumisaika','Sähköposti','Nimi','Etunimet','Sukunimi','Jäsenyys']` → `ID: id`, time columns `ignore`, `Sähköposti: email`, `Nimi: name1`, `Etunimet: name2`, `Sukunimi: name2`.
  - `English headers`: `Start time`, `Email`, `Name`, `First name`, `Last name`.
  - `anonymous form note`: the e-mails are all `anonymous`.
  - `suggests the price column and prices from euro amounts`: values `Jäsen (15 €)`, `Ei-jäsen (20,00 €)` with prices `[1500,2000]` → `{ 'Jäsen (15 €)': 1500, 'Ei-jäsen (20,00 €)': 2000 }`. Values `Jäsen`/`Ei-jäsen` → both `null`.
  - `a single price skips the price step`: `expectedCents` = the price, and `ready` without a price role.
  - `sums two price columns`: `Lippu` `Sitsit` → 1500 plus `Jatkot` `Kyllä` → 500 gives 2000, and the "not one of the prices" warning when 2000 is not a price.
  - `combines name columns into one source, order-free`.
  - `two name sources`.
  - `ids`: email; `id:7` for an anonymous row; `nimi:matti meikalainen` with neither; `#2` for a duplicate e-mail, plus its warning.
  - `empty name warning`, `unmapped price warning`, `not ready without a name role`.
  - `template chosen by headers`, and `a template never stores prices` (`templateFrom` → `roles` only, no `ignore` entries).
  - **Review Focus 2:** `reads a Windows-1252 semicolon CSV`: `formsCsv(['Nimi','Sähköposti'], [['Matti Meikäläinen','matti@example.com']], { encoding: 'windows-1252', delimiter: ';' })` gives the same sheet as the XLSX.
  - `refuses an unreadable file` with the exact message.
- [ ] **Step 2: Run** `npx vitest run src/domain/taxman/mapping.test.ts src/domain/taxman/registrations.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Real headers (local):** extend the scratchpad script from Task 2b to print `suggestMapping`'s role per column number and the number of notes, without header texts or cell values, and run it on the same real exports. An unrecognised real header gets an invented-data test with that header text and a fix. Header texts are form questions, so they may appear in tests only when they are generic (e.g. "Etunimet", "Jäsenyys"). Otherwise use an equivalent invented header.
- [ ] **Step 6: Commit:** "Map Forms columns to registrants with suggestions and templates".

### Task 8: Stored decisions and mappings

**Files:**
- Create: `src/domain/taxman/store.ts`, `store.test.ts`
- Modify: `src/config.ts` (`STORAGE_KEYS.taxman = 'mph-taxman-v1'`), `src/services/storage.ts` (`loadTaxmanState(): TaxmanState`, `storeTaxmanState(s: TaxmanState): void` via `readJson`/`writeJson` + `parseState`)

**Interfaces:**
- Consumes: `FormMapping` (Task 7).
- Produces:
  ```ts
  export type Decision =
    | { readonly type: 'assign'; readonly paymentId: string; readonly registrantId: string }
    | { readonly type: 'reject'; readonly paymentId: string; readonly registrantId: string }
    | { readonly type: 'resolvePayment'; readonly paymentId: string; readonly note: string }
    | { readonly type: 'resolveRegistrant'; readonly registrantId: string; readonly note: string };
  export interface TaxmanState {
    readonly version: 1;
    readonly decisions: Readonly<Record<string, readonly Decision[]>>; // event reference → decisions
    readonly mappings: Readonly<Record<string, FormMapping>>;
  }
  export function emptyState(): TaxmanState;
  export function parseState(raw: unknown): TaxmanState;
  export function addDecision(s: TaxmanState, ref: string, d: Decision): TaxmanState;
  export function removeDecision(s: TaxmanState, ref: string, d: Decision): TaxmanState;
  export function clearDecisions(s: TaxmanState, ref: string): TaxmanState;
  export function setMapping(s: TaxmanState, ref: string, m: FormMapping): TaxmanState;
  export function pruneState(s: TaxmanState, knownRefs: ReadonlySet<string>): TaxmanState;
  export function decisionCount(s: TaxmanState, ref: string): number;
  ```
  - **`addDecision` replaces any earlier decision about the same payment in any event** (assign, reject of the same pair, resolvePayment). A `resolveRegistrant` replaces an earlier one for the same registrant in that event. Rejects of other pairs for the payment are kept.
  - **`assign` is stored under the registrant's event**, which may differ from the payment's reference (cross-assignment, stage 2).

- [ ] **Step 1: Write the failing tests:**
  - `add, replace and remove decisions`: assigning a payment in event B removes its assignment in event A.
  - `clearDecisions removes only that reference` and keeps its mapping.
  - `pruneState drops decisions and mappings of unknown references`.
  - **Review Focus 4:** `parseState` returns `emptyState()` for `null`, `'x'`, `{version:2}`, an array, and `decisions: { '1834': [{type:'assign'}] }`. Malformed entries are dropped one by one; valid neighbours stay.
  - `round-trips through JSON`.
- [ ] **Step 2: Run** `npx vitest run src/domain/taxman/store.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the functions, then the two storage wrappers (guarded like the existing ones).
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit:** "Store The Taxman's decisions and mappings locally".

### Task 9: Matching within an event (stage 1) and amount checks

**Files:**
- Create: `src/domain/taxman/match.ts`, `match.test.ts`
- Modify: `src/domain/taxman/fixtures.ts` (add `registrant(partial)` and `payment(partial)` builders for direct `TaxPayment`/`Registrant` objects)

**Interfaces:**
- Consumes: `TaxPayment` (Task 6), `Registrant` (Task 7), `TaxEvent` (Task 5), `bestTier`, `TIER_RANK`, `nameWords` (Task 3), `findReferences` (Task 3), `Decision` (Task 8).
- Produces:
  ```ts
  export type RegistrantStatus = 'paid' | 'unpaid' | 'short' | 'double' | 'multiple' | 'over' | 'unchecked' | 'resolved';
  export interface RegistrantResult {
    readonly registrant: Registrant;
    readonly payments: readonly { readonly payment: TaxPayment; readonly how: 'auto' | 'decision' }[];
    readonly paidCents: number; readonly status: RegistrantStatus;
    readonly message: string | null;   // the Finnish amount message from §4 "Summan tarkistus"
    readonly note: string | null;      // resolveRegistrant note
  }
  export interface Suggestion {
    readonly payment: TaxPayment; readonly tier: Tier;
    readonly candidates: readonly string[];   // registrant ids, sorted
    readonly reason: string | null;           // 'Maksussa on tapahtuman <nimi> viite.' | 'Kaksi yhtä hyvää vaihtoehtoa.' | null
    readonly crossFrom: string | null;        // reference of the event whose reference the payment carries
  }
  export interface EventResult {
    readonly event: TaxEvent;
    readonly ready: boolean; readonly notReadyReason: string | null;
    readonly registrants: readonly RegistrantResult[];
    readonly suggestions: readonly Suggestion[];
    readonly unregistered: readonly TaxPayment[];        // ❓
    readonly resolvedPayments: readonly { readonly payment: TaxPayment; readonly note: string }[];
    readonly totals: EventTotals;
  }
  export interface Channel { readonly count: number; readonly cents: number }
  export interface EventTotals {
    readonly expectedCents: number; readonly registrants: number; readonly unmapped: number; readonly resolved: number;
    readonly receivedCents: number;
    readonly mobilepayRef: Channel; readonly mobilepayNoRef: Channel; readonly transfer: Channel;
    readonly paid: number; readonly suggestions: number; readonly unpaid: number; readonly unregistered: number; readonly deviations: number;
  }
  export interface MatchInput {
    readonly events: readonly { readonly event: TaxEvent; readonly registrants: readonly Registrant[] | null; readonly notReadyReason: string | null }[];
    readonly payments: readonly TaxPayment[];
    readonly knownRefs: ReadonlySet<string>;
    readonly eventSalesPoint: string;
    readonly today: string;
    readonly decisions: Readonly<Record<string, readonly Decision[]>>;
  }
  export interface MatchResult {
    readonly events: readonly EventResult[];
    readonly unmatchedNoRef: readonly TaxPayment[];   // stage 2 MobilePay payments without suggestion
    readonly otherEventPayments: number;
    readonly multiRef: readonly TaxPayment[];
  }
  export function matchEvents(input: MatchInput): MatchResult;
  export function amountStatus(expected: number | null, payments: readonly number[], prices: readonly number[]): { status: RegistrantStatus; message: string | null };
  ```
  This task implements payments that carry a selected event's reference (stage 1), the assignment order of §4 "Kohdistus tapahtuman sisällä", and `amountStatus`. Stage 2, cross-assignment and decisions are Task 10. Design `matchEvents` so that Task 10 adds candidates and applies decisions before step 2 of the order without restructuring.

  Assignment (§4, verbatim order):
  1. Sort the candidate payments by best tier descending, then date, then id.
  2. For each payment, take the registrants at its best tier.
  3. Drop those already fully covered, if any remain.
  4. If one remains, pick it. If several remain and exactly one has remaining due equal to the payment amount, pick that one. Otherwise make a suggestion with all of them and the reason `Kaksi yhtä hyvää vaihtoehtoa.`
  5. It is an **auto** assignment only when the tier is `certain`, the payment carries this event's own reference and the pick is unique. Otherwise it is a suggestion with the single candidate.
  6. A payment with tier `none` for every registrant goes to `unregistered`.

  Payer sources are `nameWords(payerName)` and `nameWords(texts.join(' '))`. Registrant sources are `nameSources` plus, against the payer name only, `payerSources`.

  `amountStatus` messages (§4):
  - `Maksettu <a> € / odotettu <b> € – puuttuu <c> €.`
  - `Maksettu kahdesti – palauta ylimääräinen maksu.`
  - `Maksu on <a> € – maksoiko useammasta lipusta?`
  - "liian suuri" uses `Maksettu <a> €, odotettu <b> €.`
  - Amounts with `formatCents`.

  Totals (§5 "Yhteenveto"):
  - **received** = assigned payments plus `unregistered` payments carrying the event's reference.
  - **mobilepayRef / mobilepayNoRef** split by whether the payment carries the reference.
  - **deviations** = registrants with status `short`, `double`, `multiple`, `over` or `unchecked`.

- [ ] **Step 1: Write the failing tests:**
  - `amountStatus`:
    - `(1500,[1500],[1500])` → paid;
    - `(2000,[1500],…)` → short, with the exact message;
    - `(1500,[1500,1500],[1500])` → double;
    - `(1500,[3000],[1500])` → multiple;
    - `(1500,[1700],[1500])` → over;
    - `(null,[1500],…)` → unchecked;
    - `(1500,[1500,-1500,1500],…)` → paid (refund nets).
  - `a certain payment with the event reference is assigned automatically`: MP `Viesti '1834'`, payer `Matti Meikäläinen`, registrant `Matti Meikäläinen`.
  - `a likely match is a suggestion`.
  - `a certain match through the message name`: payer `Pekka Virtanen`, `Viesti '1834 Liisa Virtanen'` → auto to Liisa.
  - `siblings tie`: registrants `Liisa Virtanen` and `Matti Virtanen`, payer `Pekka Virtanen` → one suggestion with two candidates and `'Kaksi yhtä hyvää vaihtoehtoa.'`, no assignment.
  - `amount breaks the tie`: the siblings with expected 1500 and 2000, payment 2000 → suggestion with the single candidate Matti (not auto, because the tier is weak).
  - `a covered registrant yields`: registrants `Matti Meikäläinen` and `Liisa Meikäläinen` (1500 each). Payment 1, `Matti Meikäläinen`, is auto to Matti. Payment 2, `Pekka Meikäläinen` (weak for both), skips the covered Matti and becomes a suggestion with the single candidate Liisa.
  - `a payment with the reference but no name match is unregistered`.
  - `deterministic`: shuffle the payments and registrants (fixed permutation) → deep-equal results.
  - `totals`: expected, received and the channel split for a mixed event.
- [ ] **Step 2: Run** `npx vitest run src/domain/taxman/match.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit:** "Match payments with references to registrants".

### Task 10: Payments without a reference, cross-assignment and decisions

**Files:**
- Modify: `src/domain/taxman/match.ts`, `match.test.ts`

**Interfaces:**
- Consumes and extends `matchEvents` from Task 9. Signatures unchanged.

  Rules (§4 "Vaihe 2", "Väärä viite", "Kohdistus" step 5):
  - **Sales points:**
    - MP payments are considered only from `eventSalesPoint` plus the selected events' `salesPoints`.
    - Stage 2 MP candidates come only from `eventSalesPoint`.
  - **Window:** a payment without a reference is a candidate for an event only when `event.start <= date <= today`. Referenced payments are not date-filtered.
  - **Stage 2 MP:** a payment with no known reference is compared with the not-yet-covered registrants of every selected event. It is always a suggestion. When it fits several events, it appears in each of them. When no candidate has tier ≥ weak, it goes to `unmatchedNoRef`.
  - **Stage 2 OP:** only incoming payments with no known reference whose amount is `k × price` (k ≥ 1 integer) for some selected event's price. Others vanish.
  - **Other events:** an MP payment carrying only references of non-selected events counts in `otherEventPayments`.
  - **Several references:** a payment with several references goes to `multiRef` and to the ❓ list of every selected event it names.
  - **Cross-assignment:** the payment carries X's reference, its best tier in X is below `likely`, and its best tier in a selected Y is ≥ `likely`. It becomes a suggestion in Y with `crossFrom = X.reference` and the reason `Maksussa on tapahtuman <X.name> viite.` It is not listed in X's ❓ list unless rejected.
  - **Decisions:**
    - `assign` locks first, in any event, even across sales points and windows.
    - `reject` removes that pair from the candidates. A referenced payment with no candidates left goes to its own event's ❓ list. An unreferenced one goes to `unmatchedNoRef` (MP), or vanishes (OP).
    - `resolvePayment` moves the payment to `resolvedPayments` of the event it is stored under.
    - `resolveRegistrant` sets status `resolved` with the note, excludes the registrant from unpaid, and keeps its payments.
    - Decisions whose payment or registrant is absent in this run are ignored (not deleted).

- [ ] **Step 1: Write the failing tests:**
  - `an MP payment without a reference is suggested to the right event`: two selected events.
  - `a candidate outside the event window is ignored`.
  - `an OP payment without a reference is a candidate only at a price multiple`: 1500 or 3000 yes, 1700 no.
  - `an OP payment with another saved link's reference is not a candidate`.
  - `unmatched MP payments without a reference are listed once`.
  - `a payment from another sales point is ignored`.
  - `cross-assignment`: X `1834`, Y `1847`, payer registered only in Y → suggestion in Y with `crossFrom '1834'`. After a reject, it is in X's `unregistered`.
  - `decisions`:
    - an accepted suggestion becomes `how: 'decision'`;
    - a linked unregistered payment pays its registrant, who leaves unpaid;
    - a resolved registrant is not unpaid;
    - a resolved payment leaves ❓;
    - a stale decision is ignored;
    - an assignment to event B removes the payment from event A's suggestions.
  - `two references in one payment` → `multiRef` and both ❓ lists.
- [ ] **Step 2: Run** `npx vitest run src/domain/taxman/match.test.ts`. Expected: FAIL (new cases).
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS (Task 9's cases too).
- [ ] **Step 5: Commit:** "Suggest payments without a reference and apply manual decisions".

### Task 11: Message templates, BCC and lists

**Files:**
- Modify: `src/domain/template.ts` (parameterise the keys), `src/domain/template.test.ts` (new cases only)
- Create: `src/domain/taxman/messages.ts`, `messages.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // template.ts
  export function renderPlainWith(template: string, values: Readonly<Record<string, string>>, keys: readonly string[]): string;
  export function findTemplateIssues(template: string, keys?: readonly string[], requireLink?: boolean): string[]; // defaults keep today's behaviour
  export const MESSAGE_KEYS: readonly string[]; // ['tapahtuma','summa','erapaiva','viite','linkki','saaja','tilinumero','bic','nimi']
  // messages.ts
  export function eventMessageValues(event: TaxEvent, org: Organisation): Record<string, string>;
  export function personMessageValues(event: TaxEvent, org: Organisation, r: RegistrantResult): Record<string, string>;
  export function renderMessage(template: string, values: Readonly<Record<string, string>>): string; // renderPlainWith(…, MESSAGE_KEYS)
  export function bccLine(emails: readonly string[]): string;   // unique, lower-case, sorted, '; '-joined
  export function unregisteredTsv(payments: readonly TaxPayment[]): string; // header + rows: Nimi\tSumma\tPäivä\tKanava\tViesti
  export function withoutEmail(results: readonly RegistrantResult[]): string[]; // display names
  ```
  - **Event level:** `summa` = prices joined `' / '` with `formatCents` + ` €`, `erapaiva` = `formatDate(due)`, `linkki` = `event.linkUrl ?? ''`, `nimi` = `''`, `saaja`/`tilinumero`/`bic` from the organisation.
  - **Person level:** `nimi` = displayName, `summa` = the missing amount (`expected − paid`, or the expected amount when unpaid).
  - **Channel labels:** `MobilePay`, `Tilisiirto`. Amounts use `centsForClipboard`.
  - **Behaviour of today's functions:** `renderPlain(template, TemplateValues)` must call the shared code and stay byte-identical. `renderHtml` is untouched.

- [ ] **Step 1: Write the failing tests:**
  - **template.test:**
    - `renderPlainWith drops lines with empty values`: `'Hei[ {nimi}],'` with `nimi ''` → `'Hei,'`, and with `'Matti'` → `'Hei Matti,'`;
    - `unknown keys stay literal`;
    - `findTemplateIssues(t, MESSAGE_KEYS, false)` reports `{foo}` but not the missing link;
    - every existing template test passes untouched.
  - **messages.test:**
    - `bccLine(['B@example.com','a@example.com','b@example.com'])` → `'a@example.com; b@example.com'`;
    - `unregisteredTsv` exact text for one MP and one OP payment;
    - `event values for a two-price event have no link`;
    - `person values give the missing amount`;
    - the default reminder rendered at event level has no line containing `{nimi}` and no `Hei ,`.
- [ ] **Step 2: Run** `npx vitest run src/domain/template.test.ts src/domain/taxman/messages.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit:** "Render reminder and collection messages from editable templates".

### Task 12: The orchestrator `runTaxman`

**Files:**
- Create: `src/domain/taxman/index.ts`, `index.test.ts`

**Interfaces:**
- Consumes: everything above.
- Produces:
  ```ts
  export interface RegistrationInput {
    readonly fileName: string;
    readonly table: { ok: true; sheet: Sheet } | { ok: false; error: string };
    readonly mapping: FormMapping;
  }
  export interface TaxmanInput {
    readonly selected: readonly TaxEvent[];
    readonly paymentFiles: readonly InputFile[];
    readonly registrations: Readonly<Record<string, RegistrationInput>>; // by reference; missing = no file yet
    readonly links: readonly SavedLink[];
    readonly state: TaxmanState;
    readonly bookkeeping: BookkeepingSettings;
    readonly taxman: TaxmanSettings;
    readonly today: string;
  }
  export interface TaxmanRun {
    readonly range: { from: string; to: string };
    readonly files: readonly PaymentFileStatus[];
    readonly duplicates: number;
    readonly notices: readonly string[];
    readonly registrationWarnings: Readonly<Record<string, readonly string[]>>;
    readonly match: MatchResult | null; // null without any usable payment file
  }
  export function runTaxman(input: TaxmanInput): TaxmanRun;
  ```
  Notices (§2, §4), exact:
  - `Lisää MobilePayn raportti tai OP:n tiliote.` (no usable payment file → `match: null`)
  - `Tilisiirtoja ei tarkistettu, koska OP:n tiliotetta ei ole lisätty. Tilisiirrolla maksaneet näkyvät maksamattomina.`
  - `MobilePay-maksuja ei tarkistettu, koska MobilePayn raporttia ei ole lisätty.`
  - `Raportissa on <N> riviä tuntematonta tyyppiä, joita ei tarkistettu.`
  - `<N> maksua kuuluu tapahtumiin, joita ei valittu.`

  `eventSalesPoint` passed to `matchEvents` is `effectiveSalesPoint(taxman, settings.salesPoints).value`. `TaxmanInput` gains `readonly salesPoints: readonly SalesPoint[]`.

  An event without a registration file, or with a mapping that is not ready, gets `ready: false`. Its reason is `Lisää tapahtuman ilmoittautumiset.` or the mapping's reason. Its payments still go through matching, so they show as ❓ and keep their totals.

- [ ] **Step 1: Write the failing tests** (end to end with fixtures):
  - **a whole run:** two events, an MP report with referenced, unreferenced and fee rows, an OP statement with a transfer and a payout, and Forms XLSX files. Expect the auto assignments, suggestions, ❓, unpaid, totals, the range and no notices.
  - **without the OP statement:** the transfer notice, and the transfer payer is unpaid.
  - **without any payment file:** `match: null` and the notice.
  - **an unknown file** keeps Bookkeeper's Helper's message in `files`.
  - **an event without registrations** is not ready, and its referenced payments are in ❓.
  - **decisions from the state** are applied.
- [ ] **Step 2: Run** `npx vitest run src/domain/taxman/index.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run typecheck && npm test`. Expected: PASS.
- [ ] **Step 5: Commit:** "Add runTaxman, the orchestrator of The Taxman".

### Task 13: Route, menu card and the event list with download instructions

**Files:**
- Modify: `src/routing.ts`, `src/routing.test.ts`, `index.html` (menu card, `<main id="taxman-view">` skeleton), `src/main.ts` (route, `TOOL_NAMES.taxman = 'The Taxman'`, `taxmanView.close()` like Bookkeeper's Helper), `src/styles/*.css` only if an existing class does not fit
- Create: `src/ui/taxman/view.ts`

**Interfaces:**
- Consumes: `groupEvents`, `downloadRange`, `knownReferences`, `pruneState`, `setStatus`, `runTaxman`, `effectiveSalesPoint` (the download instructions name the effective event sales point), the storage functions.
- Produces:
  ```ts
  export interface TaxmanView { open(): void; close(): void; }
  export function createTaxmanView(deps: {
    getSettings(): Settings;
    getLinks(): readonly SavedLink[];
    setLinks(next: SavedLink[]): void;   // main.ts stores and re-renders the saved list
  }): TaxmanView;
  ```
  - **Route:** `parseRoute('#/perinta')` → `{ view: 'taxman' }`.
  - **Menu card:** title "The Taxman", text "Tarkista, ketkä ilmoittautuneista ovat maksaneet, ja kopioi muistutukset.", icon `i-check`.
  - **Skeleton ids:** `tx-events`, `tx-range`, `tx-drop`, `tx-input`, `tx-pick`, `tx-files`, `tx-clear`, `tx-registrations`, `tx-notices`, `tx-results`, `tx-unmatched`.
  - **Memory:** file contents live only in the view closure, with the same generation-counter pattern as `ui/bookkeeping/view.ts`. `close()` drops files, results and selections, but not `localStorage`.
  - **`open()`:** loads the state, prunes it with `knownReferences(links)` and stores it if it changed.
  - **This task** renders steps 1–3 of the §2 sketch:
    - the two groups (checked ones in a closed `<details>` with "Avaa uudelleen" → `setStatus(…, 'unchecked')`);
    - checkboxes for selectable events;
    - grey rows with the reason;
    - warnings;
    - the download instructions, with the copy from §2 and the "Tänään" sentence from §Ratkaistut 6: `Tämän päivän maksut voivat puuttua vielä, ja tilisiirrot näkyvät OP:lla yleensä seuraavana pankkipäivänä. Jos odotat vielä maksuja, aja tarkistus uudelleen myöhemmin.`;
    - the shared drop zone and file list, like Bookkeeper's Helper's;
    - one registration drop target per selected event;
    - "Tyhjennä".
  - **Recalculation:** every change calls `runTaxman` and re-renders. Results rendering is a placeholder until Task 15.

- [ ] **Step 1: Write the failing test:** `routing.test.ts`: `parseRoute('#/perinta')` → `{ view: 'taxman' }`.
- [ ] **Step 2: Run** `npx vitest run src/routing.test.ts`. Expected: FAIL. Implement the route. Expected: PASS.
- [ ] **Step 3: Implement the view and wiring.**
- [ ] **Step 4: Check in the app** with Task 16's fixtures (or hand-made files):
  - selection;
  - the range;
  - reopening a checked event;
  - leaving to the menu clears the files, while the guide keeps them;
  - 390 px width;
  - desktop drop (`npm run desktop:dev`), if available.
- [ ] **Step 5: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 6: Commit:** "Add The Taxman view with event selection and download instructions".

### Task 14: The mapping UI

**Files:**
- Create: `src/ui/taxman/mapping.ts`
- Modify: `src/ui/taxman/view.ts`

**Interfaces:**
- Consumes: `previewColumns`, `suggestMapping`, `buildRegistrants`, `templateFrom`, `setMapping`, `storeTaxmanState`, `storeSettings` (via a `saveTemplate(t: MappingTemplate)` callback from `main.ts` that appends to `settings.taxman.mappingTemplates`, validates and stores).
- Produces: `renderMapping(host: HTMLElement, args: { event: TaxEvent; sheet: Sheet; mapping: FormMapping; notes: readonly string[]; onChange(m: FormMapping): void; onSaveTemplate(name: string): void }): void`.
  - Render the §3 sketch as a table: header, examples (`.bk-private`), role `<select>`, with the labels "Ohita", "Sähköposti", "Nimi, lähde 1", "Nimi, lähde 2", "Nimi, lähde 3", "Hintaluokka", "Maksajan nimi", "Tunnus".
  - Each price column gets a value → euro input table, prefilled from the mapping. Parse the input with `parseAmount`, and store cents.
  - The preview shows the registrants (name, e-mail, expected sum; personal cells `.bk-private`) and `buildRegistrants`' warnings or not-ready reason.
  - Every change stores the mapping under the reference immediately. When there is a stored mapping, the view uses it instead of calling `suggestMapping`.
  - "Tallenna pohjaksi" asks for a name in a small inline input.
- [ ] **Step 1: Implement.**
- [ ] **Step 2: Check in the app:**
  - a two-price form with a "Jäsenyys" column: the suggestions, editing a price, a reload keeps the mapping;
  - saving a template and dropping the same form for another event offers it;
  - the anonymous note.
- [ ] **Step 3: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 4: Commit:** "Let the treasurer map Forms columns with suggestions and templates".

### Task 15: Results, decisions, copying and marking checked

**Files:**
- Create: `src/ui/taxman/results.ts`, `src/ui/taxman/copy.ts`
- Modify: `src/ui/taxman/view.ts`, `src/styles/print.css` (only if a Taxman-specific print rule is needed beyond `.bk-private`)

**Interfaces:**
- Consumes: `TaxmanRun`, `EventResult`, `addDecision`, `removeDecision`, `clearDecisions`, `decisionCount`, `setStatus`, `renderMessage`, `eventMessageValues`, `personMessageValues`, `bccLine`, `unregisteredTsv`, `withoutEmail`, `copyText` (`services/clipboard.ts`).
- Produces: `renderEventCard(r: EventResult, handlers: ResultHandlers): HTMLElement` and `renderUnmatched(list: readonly TaxPayment[], events: readonly EventResult[], handlers: ResultHandlers): HTMLElement`, where
  ```ts
  interface ResultHandlers {
    decide(ref: string, d: Decision): void;  undo(ref: string, d: Decision): void;
    markChecked(r: EventResult): void;       clearDecisions(ref: string): void;
    copy(text: string, toastText: string): void;
  }
  ```
  - **Card layout:** the §5 sketch. Summary with copy buttons (`centsForClipboard`), then the lists ⚠️ / ❌ / ❓ / summapoikkeamat / selvitetyt / ✅ (✅ closed by default). Each pill has an icon, so the state reads without colour.
  - **Suggestions:** one "Hyväksy" per candidate and one "Hylkää".
  - **❓ rows and unmatched rows:**
    - "Liitä ilmoittautuneeseen…" opens an inline `<select>` of that event's registrants (for unmatched rows, every selected event's, grouped by event);
    - "Merkitse selvitetyksi…" opens an inline note input.
  - **Unpaid rows:** "Merkitse selvitetyksi…" and "Kopioi viesti" (person-level reminder; collection when the button group's toggle is set to "Perintä").
  - **Copy buttons:**
    - BCC of the unpaid;
    - BCC of the short payers;
    - the ❓ list (TSV);
    - the event-level reminder and collection texts.
  - Under the BCC button: `<N> maksamattomalla ei ole sähköpostia: …`.
  - **Without the OP statement**, the unpaid BCC copy first runs `confirm('OP:n tiliotetta ei ole lisätty, joten tilisiirrolla maksaneet ovat listalla. Kopioidaanko silti?')`.
  - **"Merkitse tarkistetuksi"** runs `confirm(`Merkitäänkö ${name} tarkistetuksi? Tapahtuman tallennetut päätökset (${n} kpl) poistetaan.`)`. On OK: `clearDecisions` + `setStatus(linkIds,'checked')`, store both, re-render.
  - **"Poista tallennetut päätökset"** runs `confirm(`Poistetaanko tapahtuman ${name} tallennetut päätökset (${n} kpl)?`)`.
  - **Data-quality note** in the summary, verbatim from §5: `Kirjanpidon viitejaossa MobilePay-maksut, joiden viestissä on muutakin kuin viite, ovat ilman viitettä -rivillä.`
  - **Privacy:** names, e-mails, messages and notes carry `.bk-private`.
- [ ] **Step 1: Implement.**
- [ ] **Step 2: Check in the app** with Task 16's fixtures:
  - accept, reject, link, resolve and undo, each surviving a reload;
  - every copy button's clipboard text;
  - print preview hides personal data;
  - marking checked moves the event, empties its decisions (`localStorage` in devtools), and a reopened event starts clean;
  - 390 px width;
  - dark theme.
- [ ] **Step 3: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 4: Commit:** "Show The Taxman's results with decisions, copy buttons and checking".

### Task 16: Settings section, documentation, help fixtures and screenshots

**Files:**
- Modify: `src/ui/settings-view.ts`, `index.html` (collapsed `<details id="taxman-panel">` like `bookkeeping-panel`)
- Modify: `docs/kayttoohje.md`, `src/docs.test.ts`, `docs/wiki/{Architecture,File-Formats,Recognition-Rules,Settings,Testing,Glossary,Home,_Sidebar}.md`
- Create: `docs/wiki/Payment-Tracking.md`
- Modify: `scripts/help-fixtures.ts` (adds `ilmoittautumiset.xlsx` and a Taxman report/statement for invented events 1834/1847), screenshots in `public/ohje/`

**Interfaces:**
- **Settings panel:**
  - fields: sales point `<select>` from the current sales points, the two column names, and two template textareas with placeholder chips for `MESSAGE_KEYS` (reuse the template editor's chip pattern);
  - issues from `findTemplateIssues(t, MESSAGE_KEYS, false)`;
  - the mapping-template list with "Poista";
  - "Palauta oletukset" (`Oletukset palautettu – tallenna, jos haluat pitää ne.` is reused);
  - **the sales point notice:** the select shows `effectiveSalesPoint(...).value`. Under it, a `callout--warn` shows `salesPointNotice(...)` when it is not `null`.
    - It is re-evaluated whenever the sales point rows in the same form change, so deleting the chosen sales point shows the notice before saving.
    - When the notice is showing on open, the collapsed The Taxman panel opens, so the notice is not hidden.
- **Guide** (§9 "Dokumentaatio"):
  - a new top-level section `## The Taxman` (slug `the-taxman`, which the view links to), written step by step: choose events, download, drop, map, read results, decide, copy, mark checked;
  - `### Link Generator` gains the start date and the status;
  - "Tietosuoja" says that decisions and mappings are stored until the event is checked, and that decisions are not exported;
  - every new message from Tasks 1, 5–8, 10, 12, 13, 15 and the settings panel goes into "Viestit ja niiden korjaaminen" under a new `### The Taxmanin viestit`.
- **`docs.test.ts`:**
  - add the fragments to `MESSAGES`: `ei voi olla eräpäivän jälkeen`, `eri tapahtumanimiä`, `eri eräpäiviä`, `Ei vakioviitettä`, `Ei eräpäivää`, `Eräpäivä ei ole vielä mennyt`, `jota The Taxman tarvitsee`, `Tiedoston rivit kattavat vain ajan`, `Ilmoittautumistiedostoa ei voitu lukea`, `Lomake ei vaadi kirjautumista`, `Käytetään pohjaa`, `ei ole annettu summaa`, `ei ole yksikään tapahtuman linkkien hinnoista`, `Ilmoittautuneella ei ole nimeä`, `Sama sähköposti on ilmoittautunut`, `Valitse sarakkeille roolit`, `Lisää tapahtuman ilmoittautumiset`, `Lisää MobilePayn raportti tai OP:n tiliote`, `Tilisiirtoja ei tarkistettu`, `MobilePay-maksuja ei tarkistettu`, `riviä tuntematonta tyyppiä`, `kuuluu tapahtumiin, joita ei valittu`, `Kaksi yhtä hyvää vaihtoehtoa`, `Maksussa on tapahtuman`, `puuttuu`, `Maksettu kahdesti`, `maksoiko useammasta lipusta`, `maksamattomalla ei ole sähköpostia`, `Kopioidaanko silti`, `Tapahtuman tallennetut päätökset`, `Poistetaanko tapahtuman`, `Kirjanpidon viitejaossa`, `Tämän päivän maksut voivat puuttua`, `Tapahtumamyynnin myyntipaikkaa ei enää löydy`, `niin The Taxman tietää, mistä tapahtumamaksut tulevat`;
  - require the `the-taxman` section;
  - add `'Payment-Tracking'` to `WIKI_PAGES`.
- **Wiki** (English):
  - `Payment-Tracking.md`: the data flow, matching rules, tiers, assignment order, stage 2, cross-assignment, decisions and storage lifecycle, the XLSX reader, and the "Future work" item about Bookkeeper's Helper's reference split;
  - the updates listed in §9;
  - glossary terms *registration* (ilmoittautuminen) and *cross-assignment* (ristikohdistus);
  - link the first mention of every glossary term on each page (the test enforces it);
  - no real-looking 5–6-digit numbers except 12345/23456/34567; use references 1834/1847.
- **Screenshots** (Testing.md "Help fixtures" procedure):
  - `taxman-valinta.png` (event list and range), `taxman-mappays.png`, `taxman-tulokset.png`;
  - invented data only; look at each image before committing.

- [ ] **Step 1:** Implement the settings panel. Check that saving, exporting and importing (v2 and v3 files) work in the app.
- [ ] **Step 2:** Add the `MESSAGES` fragments, the section check and the wiki page name to `docs.test.ts`. Run `npx vitest run src/docs.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Write the guide and the wiki. Run `npx vitest run src/docs.test.ts` and `bash scripts/wiki-links.test.sh`. Expected: PASS.
- [ ] **Step 4:** Extend `help-fixtures.ts`, run `npm run help:fixtures`, take the three screenshots and reference them in the guide.
- [ ] **Step 5: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 6: Commit:** "Document The Taxman in the guide and the wiki, with its settings panel".

### Task 17: Acceptance test with real files, then the whole branch (local, nothing committed)

**Files:** none committed. The script and every real file stay outside the repository. The script lives in the session scratchpad.

**Goal:** run 1–2 past events through the whole chain with the real files, and compare the result with the old payment form ("maksukilke"), which records who paid. Report **only counts**. The number of false "maksettu" must be **0**.

- [ ] **Step 1: Ask the user for:**
  - the paths of the real files: the MobilePay report(s), the OP statement (optional), the Forms registration export(s), and the maksukilke export(s);
  - for each event: the reference, the price(s), the start date and the due date. These are typed into the script's arguments or a scratchpad JSON, never into the repo.
- [ ] **Step 2: Write `acceptance.ts` in the scratchpad.**
  - **Inputs:**
    - build `SavedLink` objects from the event details;
    - read every file into `InputFile`s;
    - build the mapping with `suggestMapping`. When it is not ready, the script stops and prints which roles are missing and the suggested role per column number (no header texts), and the user tells which column number gets which role. Price amounts per option are given by the user by option number; option texts are never printed.
  - **Run:** `runTaxman` with `emptyState()`, `DEFAULT_BOOKKEEPING`, default Taxman settings with the event sales point given as an argument, and `today` = the run date.
  - **Ground truth:** "paid according to maksukilke" = a registrant whose lower-cased e-mail appears in the maksukilke export, or, when the e-mail is missing, whose `nameWords` equals a maksukilke name's `nameWords`.
  - **Counts per event:**
    - **oikein kohdistetut:** status `paid` with `how: 'auto'`, and paid according to maksukilke;
    - **ehdotukset:** the number of suggestions;
    - **väärät "maksettu":** status `paid` (auto) but not paid according to maksukilke. Also counted here: an auto assignment whose payment's payer, by maksukilke, paid for a different registrant (same payer name in maksukilke linked to another e-mail);
    - **maksamattomat:** status `unpaid`, with the sub-count "joista maksukilkkeen mukaan maksanut".
  - **Privacy:** the script prints only those numbers per event, plus totals. No names, e-mails, amounts per person or messages. It writes nothing to disk.
- [ ] **Step 3: Run** `npx tsx <scratchpad>/acceptance.ts <args>` and report the counts to the user.
- [ ] **Step 4: If false "maksettu" > 0:**
  - **Diagnose:** stop and ask the user for permission to inspect those rows locally. Print them to the terminal only, never to a file or the conversation summary beyond what the user allows.
  - **Reproduce:** write an invented-data test (Task 3/9/10 style) that recreates the failure, for example a name pattern or a reference format.
  - **Fix and commit:** apply the fix in the domain, commit it ("Do not auto-assign <case>"), and re-run Step 3.
  - **Discrepancies:** a disagreement caused by maksukilke itself being wrong (the user confirms) is reported as such and not "fixed".
  - **Repeat** until the count is 0.
- [ ] **Step 5: Tune if needed:** if "joista maksukilkkeen mukaan maksanut" is large, look at the counts by cause (no name match, outside the window, only an OP transfer without the statement). Report them, and propose spec changes to the user rather than changing tier rules silently.
- [ ] **Step 6:** Update the spec's "Avoimet asiat" lines on the Forms headers and PSP-viite with the confirmed structure (header names only, no answers or values). Commit: "Record the confirmed Forms export and report structure".
- [ ] **Step 7: Run** `npm run typecheck && npm test && npm run build` and `git diff --stat main -- src/domain/bookkeeping` (expect empty).
  - `git status` must be clean.
  - `git ls-files | grep -iE 'xlsx|kilke|acceptance'` prints nothing.
  - Delete the scratchpad scripts' outputs if any were made.

### Task 18: Price safety, totals beside "Saatu" and decision conflicts (user review 18.12.2026)

Brief: `.superpowers/sdd/2026-12-17-the-taxman/task-18-brief.md` (in the execution workspace). Summary: an unmapped price option (also a blank answer) never yields 0 €; suggested amounts need confirmation before a multi-price event is checked; the summary shows multi-reference and resolved payment sums beside "Saatu"; conflicting decisions in two events show a warning. Runs before Task 17.

### Note (18.12.2026): real-file checks done by the treasurer

The user does not hand over real files or their paths. Tasks 2b, 7 step 5 and 17 are replaced by the treasurer's own test in the app with 1–2 past events, compared with the old payment form ("maksukilke"). Any defect is reported with invented names and becomes an invented-data test. The branch is not merged before the user's feedback.

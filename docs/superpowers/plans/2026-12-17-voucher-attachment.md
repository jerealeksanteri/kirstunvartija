# Voucher Attachment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Lataa tositteen liite" button for every sales point in Bookkeeper's Helper. It downloads a CSV with the original MobilePay report header and the byte-identical original rows of exactly the settlements on this statement.

**Architecture:**
- Report rows already come from `readCsv` records that know their byte ranges. `ReportRow` gains its source file index and byte range.
- A new pure `attachment.ts` assembles the attachment from the original bytes, like `clean.ts` does for the statement.
- The orchestrator builds one attachment per sales point, only while the download gate is open.
- The UI adds the button to the sales point cards.

**Tech Stack:** Vite 8, TypeScript (strict, `noUncheckedIndexedAccess`), Vitest (node environment), Tauri 2. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-16-mobilepay-helper-design.md`, section "Tositteen liite" (and "Latauksen ehto").

## Global Constraints

- **Commits:** no trailers (no `Co-Authored-By`, no "Generated with"). The author is the repo-local git config; never override it. Use plain sentence-style messages.
- **Public repo:** no real organisation data in code, tests, fixtures or docs. Use sales points `12345` / `23456` / `34567`, merchant id `100000`, fixture customer `Testi Asiakas`.
- **Money:** integer cents. Never sum floats.
- **Privacy:**
  - Name and phone columns are never read into the parsed model. They are only copied as raw bytes into the attachment.
  - Nothing goes to console or storage.
  - The attachment is produced only on the user's request.
- **Byte fidelity:** attachment rows are slices of the original file bytes, never re-serialised.
- **Gate:** no attachment bytes exist while `gate.open` is false.
- **UI copy:** Finnish. Reuse the existing classes. `npm run typecheck && npm test && npm run build` must pass at every commit.

## Review Focus

1. **A newest-first report.** The attachment keeps the file's own row order, and it still contains every row of the settlement → test in Task 2.
2. **Two overlapping reports of the same sales point.** Every row appears once, taken from the file the ledger used → test in Task 2.
3. **A combined report with two sales points.** Each attachment contains only its own sales point's rows → test in Task 2.
4. **A report whose last row has no line terminator, followed by rows from another file.** The rows must not be glued onto one line → test in Task 2.
5. **January with a cross-year weekly settlement.** The attachment holds the whole settlement, and its non-payout sum equals current + previous-year net for that sales point → test in Task 3.

---

### Task 1: Report rows carry their source and byte range

**Files:**
- Modify: `src/domain/bookkeeping/report.ts`, `src/domain/bookkeeping/report.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // ReportRow gains:
  readonly source: number;     // index of the report file in the run (parseReport's `source` argument)
  readonly byteStart: number;  // CsvRecord.byteStart
  readonly byteEnd: number;    // CsvRecord.byteEnd (exclusive, includes the line terminator if any)
  export function parseReport(fileName: string, table: CsvTable, s: BookkeepingSettings, source?: number): ParseResult<readonly ReportRow[]>; // source defaults to 0
  ```

- [ ] **Step 1: Write the failing tests** in `report.test.ts`:
  - `it('records each row's source and byte range')`: for `bytes = mpCsv(ledger(...), { bom: true, quoteAll: true })` and `parseReport('r.csv', readCsv(bytes), DEFAULT_BOOKKEEPING, 3)`, every row has `source` 3. `new TextDecoder().decode(bytes.slice(row.byteStart, row.byteEnd))` equals that record's raw text, including its `\n`.
- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping/report.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Copy `byteStart`/`byteEnd` from the record and `source` from the argument.
- [ ] **Step 4: Run** `npm run typecheck && npm test`. Expected: PASS. Existing callers keep working through the default.
- [ ] **Step 5: Commit:** "Keep each MobilePay report row's source and byte range".

### Task 2: Attachment builder

**Files:**
- Create: `src/domain/bookkeeping/attachment.ts`, `src/domain/bookkeeping/attachment.test.ts`

**Interfaces:**
- Consumes: `CsvTable` (`csv.ts`), `ReportRow` with `source`/`byteStart`/`byteEnd` (Task 1), `Period` (`settlements.ts`).
- Produces:
  ```ts
  export interface ReportSource { readonly name: string; readonly bytes: Uint8Array; readonly table: CsvTable }
  export type Attachment =
    | { readonly ok: true; readonly salesPoint: string; readonly fileName: string; readonly bytes: Uint8Array }
    | { readonly ok: false; readonly salesPoint: string; readonly error: string };
  export const ATTACHMENT_FORMAT_ERROR =
    'Raportit ovat eri muodossa. Lataa myyntipaikan raportti yhtenä tiedostona, niin liite voidaan muodostaa.';
  /** periods: the sales point's settlements on this statement; from/to: the statement's ISO booking-date range. */
  export function buildAttachment(salesPoint: string, periods: readonly Period[], sources: readonly ReportSource[], from: string, to: string): Attachment;
  export function attachmentFileName(salesPoint: string, from: string, to: string): string; // 'MobilePay_12345_2026-01-05_2026-01-30.csv'
  ```

Rules (spec, "Tositteen liite"):
- **Rows:** all rows of all given periods, payout rows included. A row appears once even if two periods share it, though they don't.
- **Order:** sources in the order they first occur in the periods' rows. Within a source, ascending `byteStart`, which is the file's own order and holds for newest-first files too.
- **Header:**
  - Use the header record bytes of the first source used.
  - If any other source used has different header record bytes (ignoring the line terminator), return `{ ok: false, error: ATTACHMENT_FORMAT_ERROR }`.
  - Prefix `EF BB BF` when the first source's `table.bom` is true.
- **Terminators:**
  - Copy each row's `[byteStart, byteEnd)`.
  - If a copied row does not end in `\n` and another row follows, insert the first source's line terminator first: `\r\n` if its header record ends in `\r\n`, else `\n`.
  - The output ends exactly as its last copied row ends.

- [ ] **Step 1: Write the failing tests** (fixtures: `ledger`, `mpCsv`, `readCsv`, `parseReport` with `source`, `buildLedgers`):
  - `it('copies the header and the settlement rows byte for byte')`:
    - Input: a 3-day ledger of `12345` with refunds and an `extra` row, one file with BOM and `quoteAll`. Settlements are days 1–2.
    - Expected: `bytes` equals BOM + header bytes + the original bytes of exactly those rows. The test compares slices directly.
  - `it('keeps the file order of a newest-first report')`: `newestFirst: true` → the attachment rows appear in the same order as in the file.
  - `it('takes only this sales point from a combined report')`: a file mixing `12345` and `23456` → the `12345` attachment contains no `23456` row.
  - `it('includes each row once from overlapping reports')`: two overlapping files → the row count equals the settlement row count, and every row comes from the source the ledger kept.
  - `it('separates rows when a file ends without a line break')`:
    - Input: the first file's last row has no terminator, and the second file supplies later rows.
    - Expected: the output parses with `readCsv` into the right number of records. *(Review Focus 4)*
  - `it('refuses to mix reports with different headers')`: the second source has its columns quoted differently → `ok: false` with `ATTACHMENT_FORMAT_ERROR`.
  - `it('names the file by sales point and statement dates')`.
  - `it('keeps customer name and phone in the copied rows')`: the attachment text contains `Testi Asiakas`. This confirms the raw bytes are copied while the model never reads them.
- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping/attachment.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `buildAttachment` and `attachmentFileName`.**
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit:** "Build the voucher attachment from the original report rows".

### Task 3: Attachments in the run, behind the gate

**Files:**
- Modify: `src/domain/bookkeeping/index.ts`, `src/domain/bookkeeping/index.test.ts`

**Interfaces:**
- Consumes: `buildAttachment`, `ReportSource` (Task 2), `parseReport(…, source)` (Task 1).
- Produces:
  ```ts
  // BookkeepingResult gains:
  readonly attachments: readonly Attachment[] | null; // null while the gate is closed; one per sales point with a counted settlement, sorted like `current`
  ```

Rules:
- Each valid report file gets the next `source` index, and its `{ name, bytes, table }` goes into the `sources` array at that index.
- **Periods per sales point:**
  - Take the matches whose period is counted (status not `missing` or `incomplete`), de-duplicated, grouped by `period.salesPoint`.
  - Order the groups as in `current`; sales points that occur only in `previousYear` come after.
- Use `statement.from`/`statement.to` for the file name.
- `attachments` is null when `gate.open` is false, the same as `cleaned`.

- [ ] **Step 1: Write the failing tests:**
  - `it('builds one attachment per sales point whose sums match the voucher')`:
    - Input: the full-month fixture with sales points `12345`, `23456` and `34567`, one combined file and one separate file.
    - For each attachment, parse `bytes` with `readCsv` + `parseReport` + `buildLedgers`.
    - Expected: Σ non-payout `amountCents` = Σ (debit − credit) of that sales point's Pankki and Netto lines (current + previousYear).
    - Expected: Σ payout `amountCents` = −Σ of that sales point's removed statement rows.
    - Expected: per type, the sums equal `totals` (sale, refund, fees, other).
  - `it('includes the previous-year rows of a cross-year settlement')`: a January fixture with a weekly settlement 29.12.–4.1. gives one attachment, and its non-payout sum = current net + previous-year net. *(Review Focus 5)*
  - `it('has no attachments while the gate is closed')`: the mid-period fixture → `attachments` is null.
  - `it('reports the format error per sales point')`: two files of `12345` with different headers → that entry is `ok: false`, and the other sales points still get attachments.
- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping/index.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run typecheck && npm test`. Expected: PASS.
- [ ] **Step 5: Commit:** "Offer a voucher attachment per sales point when downloads are allowed".

### Task 4: "Lataa tositteen liite" button

**Files:**
- Modify: `src/ui/bookkeeping/cards.ts`, `src/ui/bookkeeping/results.ts` (pass attachments), `src/ui/bookkeeping/view.ts` (only if the save helper lives there), `README.md`

**Interfaces:**
- Consumes: `BookkeepingResult.attachments` (Task 3), `saveFile` (`src/services/platform.ts`), `toast`.

- [ ] **Step 1: Implement the button.**
  - **Placement:** a secondary button "Lataa tositteen liite" with the download icon in each sales point card in "Summat myyntipaikoittain". For a sales point that appears only in the previous-year section, the button goes on that card.
  - **Saving:** `saveFile(bytes, { fileName, filter: { name: 'CSV-tiedosto', extensions: ['csv'] } })`. Show the toast "Liite tallennettu" on desktop and "Liite ladattu" on web, the same as the cleaned statement.
  - **Gate closed:** the button is disabled and has the title "Ei voi ladata – katso syy yhteenvedosta." (the voucher callout already explains why).
  - **`ok: false`:** show the error text in place of the button.
- [ ] **Step 2: Update the README.** In the Bookkeeper's Helper section, add one bullet: the per-sales-point attachment contains the original report rows of this statement's settlements and is meant to be attached to the voucher in Kitsas.
- [ ] **Step 3: Verify in the browser.** Run the dev server on port 5174 with fixture files generated into a scratch directory, never committed.
  - The buttons download files whose rows equal the source rows (`diff` against the source minus the other rows).
  - The buttons are disabled with a mid-period fixture.
  - A combined file gives separate attachments.
  - Check light and dark mode at 390 px.
- [ ] **Step 4: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 5: Commit:** "Add the voucher attachment download to the sales point cards".

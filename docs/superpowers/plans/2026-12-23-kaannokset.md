# Finnish and English Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the treasurer use every tool, message and the whole user guide in Finnish or English, without changing any sum, file or payer message; ready to release as 2.2.0.

**Architecture:** Every text the app shows moves to `src/texts/fi/` and `src/texts/en/`, typed against each other, and code reads it by name from the live binding `texts`. `index.html` holds only text names, filled in before the first view. The language is chosen once at start, before the database opens, and changing it stores the choice and reloads the page.

**Tech Stack:** TypeScript (strict), Vite, Vitest (node environment, no DOM), Tauri 2. No new dependencies, no Rust changes, no database schema change.

**Spec:** `docs/superpowers/specs/2026-12-23-kaannokset-design.md` (Finnish). Read it first: its vocabulary (section 2), the list of what stays the same in both languages (section 3) and the column table (section 4) are not repeated here.

## Global Constraints

- **Finnish texts do not change**, except where the spec says so. Existing tests keep their Finnish expectations, and the language in tests is Finnish unless a test changes it.
- **Text is never used in logic:** no comparison, key or lookup by a text from `src/texts/`.
- **A text is read when it is used,** never at module level, where the language is not yet chosen.
- `src/domain/bookkeeping/`: move texts, change no calculation. Never change routes, stored fields, transfer file fields, `MIGRATIONS`, the Tauri identifier or the names of saved files.
- **Same in both languages:** amounts, dates, sorting (`'fi'`), payer templates and `{…}` placeholder names, default column and row type names, regex group names. Technical `Syy:` details are already English and stay.
- **English:** British spelling, short sentences, says what to do next, vocabulary of spec section 2, quotation marks “ ” and apostrophe ’. MobilePay names in English with Finnish in brackets where the spec asks for it.
- **Real data:** never open, print or copy it. Never start a release build, or any build with the app's own identifier, on the treasurer's computer. Check in the browser (`npm run dev`) or in the isolated build of `docs/wiki/Testing.md`.
- **Invented data only:** Esimerkkiyhdistys ry, sales points 12345 / 23456 / 34567, names such as Testi Asiakas and Matti Meikäläinen, `@example.com`, IBAN `FI21 1234 5600 0007 85`.
- Every question goes through `askConfirm`. Toasts, errors and console output never contain a name, e-mail or note.
- Leave alone: the Tulosta button in the desktop app, and the short number's new default column name of 12.1.2027. Both are separate work.
- Commits are plain sentences **without trailers**. "The checks" below means `npm run typecheck && npm test && npm run build`; they pass at every commit. Push and open pull requests only when the treasurer asks.

## Review Focus

1. An English-speaking treasurer drops an English MobilePay report before typing the column names: the message is in English and names the columns that the settings expect, so that they can be found and changed (Task 4 test).
2. The language is switched while the database is still opening or old data is being moved: the reload waits, and nothing is written twice (Task 7 test).
3. One of something in English: "1 link and 2 collection cases", not "1 links" (Task 5 and 6 tests).
4. A Finnish predecessor's transfer file is imported into the English app: templates, column names and event names stay exactly as they were (Task 5 test).
5. The system language is Filipino (`fil-PH`), which starts with the same letters as Finnish: the app starts in English (Task 7 test).

## Decisions made in this plan

- **The binding is called `texts`**, not `t`, because `t` is a common local name in this code.
- **The type check is not enough for values.** TypeScript accepts an English function that ignores a parameter. A test calls every text function with marker values and requires the same markers in both languages. For this, a text function takes only strings and counts, one by one; amounts, dates and lists are formatted before the call.
- **Two pull requests.** PR 1 is Tasks 1–6: the texts move, English exists but cannot be chosen, and the app looks as before. PR 2 is Tasks 7–11: the switch, the English guide and the release. `main` can be released between them.
- **`localStorage` that cannot be written:** the language does not change, and the app says `Kieltä ei voitu vaihtaa.` / `The language could not be changed.` The spec does not name this case.
- **Not asked about:** ticked events or rows without files. Nothing has been typed, and leaving the page forgets them today without a question.
- **The bank line marker is optional** (`bank?: true`), so that existing `toEqual` tests of voucher lines stay as they are.
- **Screenshot files have the same names** in `public/ohje/` and `public/ohje/en/`.

## File Structure

| File | Responsibility |
|---|---|
| `src/texts/index.ts` (new) | `Language`, `Texts`, the live bindings `texts` and `language`, `setLanguage` |
| `src/texts/{fi,en}/*.ts` (new) | One file per area: `common`, `page`, `start`, `links`, `references`, `settings`, `bookkeeping`, `taxman`, `debts`; `index.ts` joins them |
| `src/texts/render.ts` (new) | For tests: every text of a language as plain strings |
| `src/texts/texts.test.ts`, `src/texts/sources.test.ts` (new) | The two languages match; no text is left in or misused by the code |
| `src/ui/page-texts.ts` (new) | Fills `index.html` |
| `src/services/language.ts` (new) | Which language to start in, and storing the choice |
| `src/ui/language-switch.ts` (new) | The switch in the top bar and what happens before the reload |
| `src/ui/unsaved.ts` (new) | Whether a form differs from its starting state |
| `docs/user-guide.md`, `public/ohje/en/*.png` (new) | The English guide |

---

## PR 1: the texts

### Task 1: Two languages that must match

**Files:**
- Create: `src/texts/index.ts`, `src/texts/{fi,en}/{index,common}.ts`, `src/texts/render.ts`, `src/texts/texts.test.ts`, `src/texts/sources.test.ts`
- Modify: `src/ui/{confirm,toast,save-notice}.ts` (their texts go to `common`), `docs/wiki/{Development,Architecture}.md`

**Interfaces (produces):**

```ts
// src/texts/index.ts
export type Language = 'fi' | 'en';
export type Texts = typeof fi;
export let language: Language;            // starts as 'fi'
export let texts: Texts;                  // live binding: import { texts } from '../texts'
export function setLanguage(next: Language): void;
// src/texts/fi/common.ts:  export const common = { cancel: 'Peruuta', … };   no `as const`
// src/texts/en/common.ts:  export const common: Texts['common'] = { cancel: 'Cancel', … };
// src/texts/render.ts, used only by tests
export function renderAll(t: Texts): ReadonlyMap<string, string>;   // 'common.cancel' → 'Peruuta'
```

`renderAll` calls a function text twice: with `‹1›`, `‹2›`, … as its arguments (key `path`), and with the number `1` for every argument (key `path#one`). The annotation is on each English area, because the type check finds an extra text only in an object literal.

- [ ] **Step 1: Write the failing tests**

`texts.test.ts`:

```ts
it('has the same texts in both languages', () => expect([...en.keys()]).toEqual([...fi.keys()]));
it.each(both)('has no empty text in %s', (_, all) => expect([...all].filter(([, s]) => !s.trim())).toEqual([]));
it('uses the same values in both languages', () => {
  const marks = (s: string) => [...new Set(s.match(/‹\d+›/g))].sort();
  expect([...fi].filter(([k, s]) => `${marks(s)}` !== `${marks(en.get(k)!)}`).map(([k]) => k)).toEqual([]);
});
it('has no Finnish left in the English texts', …);  // entries with [äöÄÖ], minus ENGLISH_WITH_FINNISH: readonly string[] of keys
it('changes the language for everyone who reads it', …);  // setLanguage('en') → texts.common.cancel 'Cancel'; afterEach setLanguage('fi')
```

`sources.test.ts` parses every `src/**/*.ts` except tests, `src/texts/` and `fixtures.ts` with `parseSync` from `vite` (sources through `import.meta.glob`, as `docs.test.ts` does):
- `reads no text at module level`: no reference to the imported `texts` or `language` outside a function body. Test the finder itself with `const A = texts.common.cancel` (found), `const f = () => texts.common.cancel` (not found) and `const o = { get a() { return texts.common.cancel; } }` (not found).
- `has no Finnish outside the text files`: string literals and template parts with `[äöÄÖ]`. `ALLOWED: Record<path, readonly string[]>` lists the literals that stay for good. `NOT_MOVED: readonly string[]` lists whole files that later tasks move; it starts with every file that has one now, and Tasks 4–6 empty it.

- [ ] **Step 2: Run** `npx vitest run src/texts`. Expected: FAIL (no module).
- [ ] **Step 3: Implement**, and move the texts of the three UI files. `common` also gets words that several areas use, when the meaning is the same: Peruuta, OK, Tallenna, Poista, Kopioi, Yritä uudelleen, `Linkkiä ei voitu avata. …`, `Selain esti kopioinnin. …`.
- [ ] **Step 4: Run** the checks. Expected: PASS, with no existing test changed.
- [ ] **Step 5: Wiki.** Development → "User-facing messages": a text is written in both text files, read as `texts.<area>.<name>` when it is used, takes ready strings and counts, and is never compared. Architecture: `src/texts/` in the directory structure and one paragraph on the live binding.
- [ ] **Step 6: Commit** "Keep the app's texts in Finnish and English files that must match"

### Task 2: Recognise bank lines without their label

**Files:**
- Modify: `src/domain/bookkeeping/reconcile.ts:38-49,201-226`, `src/domain/bookkeeping/index.ts:68,204-207`
- Test: `src/domain/bookkeeping/reconcile.test.ts`

**Interfaces (produces):** `VoucherLine` gains `/** The bank line of the voucher: the settlements' net. */ readonly bank?: true;`, present only on that line, like `detail`.

- [ ] **Step 1: Write the failing test** "marks exactly the bank line of each voucher": over the reconciliation of the existing "always balances the voucher" test, for every `SalesPointTotals` the lines with `bank` are the ones labelled `Pankki` (`current`) or `Netto (siirtosaamisia vastaan)` (`previousYear`), and their debit − credit is `totals.net` (no such line when the net is 0). A raw row type named `Pankki` in a report gives a line without `bank`.
- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping`. Expected: FAIL.
- [ ] **Step 3: Implement.** `voucherNetCents` filters by `l.bank`; delete `BANK_LABELS` in `index.ts`. The copy in `reconcile.test.ts:71` stays, because it checks the Finnish labels.
- [ ] **Step 4: Run** the checks. Expected: PASS.
- [ ] **Step 5: Commit** "Mark the bank line of a voucher instead of recognising it by its label"

### Task 3: Texts of the page

**Files:**
- Create: `src/ui/page-texts.ts`, `src/ui/page-texts.test.ts`, `src/texts/{fi,en}/page.ts`
- Modify: `index.html`, `src/main.ts`, `src/menu.test.ts`, `src/docs.test.ts:322-328`

**Interfaces (produces):**

```ts
/** The text at a dotted path under texts.page; throws when there is none. */
export function pageText(path: string): string;
/** Fills every element that names a text, and sets <html lang>. Called once, first thing in main.ts. */
export function fillPage(root?: Document): void;
```

Markup: `data-t="menu.title"` sets the text of an element that is otherwise empty. `data-t-aria-label`, `data-t-title`, `data-t-placeholder` and `data-t-href` set that attribute. Text beside an icon or another element gets its own `<span data-t>`. The hint of the reference pattern is three spans around its two `<code>` elements.

- [ ] **Step 1: Save the old page's texts** for step 5: with a one-off script in a temporary folder, write the text nodes and the four attributes of the current `index.html` in document order to a file.
- [ ] **Step 2: Write the failing tests** on `index.html?raw`:
  - every `data-t…` name gives a non-empty string in both languages, and every text of `page` is used on the page;
  - inside `<body>`, without comments and the icon sprite, no text node has a letter except `Kirstunvartija` and the two group names `(?<myyntipaikka>…)` and `(?<paiva>…)`, and no `aria-label`, `title` or `placeholder` is written directly;
  - an element with `data-t` has no content of its own.
  - `menu.test.ts` reads each heading through `pageText`; its expected Finnish headings and links stay as they are.
  - `docs.test.ts` "has a section for every Ohje link" reads the targets through `data-t-href`; the expected Finnish list stays.
- [ ] **Step 3: Run** `npx vitest run src/ui/page-texts.test.ts src/menu.test.ts src/docs.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implement.** English link targets: `#/ohje/payment-links`, `standard-references`, `bookkeeping`, `payment-tracking`, `collection`. The document title and description in `<head>` stay.
- [ ] **Step 5: Compare.** Run the script of step 1 on the new page with the Finnish texts put in. Expected: no difference. Then look at every view in the browser: icons, gaps and optional labels as before, in both themes.
- [ ] **Step 6: Run** the checks. Expected: PASS.
- [ ] **Step 7: Commit** "Fill the page's texts from the text files"

### Task 4: Kirjanpito in both languages

**Files:**
- Create: `src/texts/{fi,en}/bookkeeping.ts`, `src/domain/bookkeeping/languages.test.ts`
- Modify: `src/domain/bookkeeping/{index,reconcile,settlements,statement,report,settings,attachment,fixtures}.ts`, `src/ui/bookkeeping/{view,results,cards}.ts`, `src/texts/sources.test.ts`

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces, in `src/domain/bookkeeping/fixtures.ts`, for Tasks 6, 8 and this one:

```ts
/** DEFAULT_BOOKKEEPING with the English MobilePay names of the spec's table; OP's names stay Finnish. */
export const ENGLISH_BOOKKEEPING: BookkeepingSettings;
// mpCsv(rows, opts) gains opts.english?: true: the header and the row types in English. Rows are written as before.
```

Columns the table does not have are invented and marked so in a comment: `Country`, `Payment solution`, `Time`, `Fee`, `Net amount`, `Currency`, `Customer phone number`, `Category`, `Payout number`, `Payout account`.

- [ ] **Step 1: Write the failing tests** in `languages.test.ts` (`afterEach(() => setLanguage('fi'))`)

| Test | Assertion |
|---|---|
| the same month in both languages | for an open month, a month with an error and a January with the previous year: `gate.open`, `removedCents`, `voucherNetCents`, `counts`, all `totals`, and debit, credit and `bank` of each voucher line are equal |
| the files are the same bytes | cleaned statement and every attachment: `toEqual` on the bytes, and equal file names |
| voucher labels follow the language | English (`Bank` also has `bank: true`): `Bank`, `Net (against accrued receivables)`, `MobilePay fees`, `Sales, reference 1834`, `Sales without a reference`; a refund line starts with the file's own `Hyvitys` |
| reads a report in English | `mpCsv(rows, { english: true })` with `ENGLISH_BOOKKEEPING` gives the same totals, voucher sums and gate as the Finnish report with the defaults |
| an English report with the default settings | not ok; in English the error starts with `Unknown file`, and it has `Kirjauspäivä` and `Tyyppi`, the names that the settings expect |
| leaves the English name and phone out of the key | `parseReport` of an English report: no `key` has `Testi Asiakas` or `+358` |
| the missing message column is named as in the settings | defaults: the present Finnish sentence, unchanged; with `ENGLISH_BOOKKEEPING` in English: has `Message` and `Personal information (Henkilökohtaiset tiedot)` |

- [ ] **Step 2: Run** `npx vitest run src/domain/bookkeeping`. Expected: FAIL.
- [ ] **Step 3: Implement.** `PERSONAL_COLUMNS` gains `'customer name'` and `'customer phone number'`. Label tables such as `KIND_LABELS` and `STATUS` keep their classes and icons and read the text when drawing. `ALLOWED` gets the default names in `settings.ts`; the area's files leave `NOT_MOVED`.
- [ ] **Step 4: Run** the checks. Expected: PASS.
- [ ] **Step 5: Compare the literals.** With a one-off script, list the string literals that these files had in `c7a79c1` and that neither the files nor `texts/fi` have now. Explain each one (typically a sentence that is now one text instead of two parts).
- [ ] **Step 6: Commit** "Move Kirjanpito's texts to the text files and add them in English"

### Task 5: Maksulinkit, Vakioviitteet, settings and start in both languages

**Files:**
- Create: `src/texts/{fi,en}/{start,links,references,settings}.ts`
- Modify: `src/domain/{accents,amount,catalogue,iban,links,payment,reference,settings,template,transfer}.ts`, `src/domain/legacy/migrate.ts`, `src/domain/taxman/settings.ts` (validation and `salesPointNotice`), `src/app.ts`, `src/config.ts`, `src/services/*.ts` where they have texts, `src/ui/{event-dialog,instructions,payment-form,saved-list,settings-view,start-view,summary}.ts`, `src/ui/references/*.ts`, `src/ui/help/view.ts`, `src/texts/sources.test.ts`
- Test: the existing test files of these modules

**Interfaces:**
- Consumes: Task 1.
- Produces: `placeholderChips(): readonly { insert: string; label: string }[]` instead of `PLACEHOLDER_CHIPS`; `accentName(id: string): string` (`ACCENTS` loses its names); `texts.common.tools: { links, references, bookkeeping, taxman, debts }` instead of `TOOL_NAMES`; `guideUrl(): string` in `config.ts` instead of `GUIDE_URL`, from `texts.start.guideFile` (`kayttoohje.md` / `user-guide.md`) and `texts.start.guideSection` (`tietokanta-on-vioittunut-tai-kadonnut` / `the-database-is-damaged-or-missing`).

- [ ] **Step 1: Write the failing tests** (each resets the language)

| File | Assertion |
|---|---|
| `references/rows.test.ts` | English `deletionQuestion('Sitsit', { links: 1, decisions: 0, used: 0, debts: 2, mapping: false })` is `Delete Sitsit? This also deletes 1 link and 2 collection cases. This cannot be undone.`; with `links: 2, debts: 1`: `2 links and 1 collection case` |
| `settings.test.ts` | `parseSettings(JSON.parse(JSON.stringify(toSettingsFile(s, c))))` of settings with an own template and Finnish column names is equal in both languages and to `s`, and the file's text is equal in both languages |
| `transfer.test.ts` | the transfer file has no key or value for the language |
| `template.test.ts` | `DEFAULT_TEMPLATE` rendered with the same values is equal in both languages; `placeholderChips()` has the same `insert` list in both and other labels |
| `start-view.test.ts` | English `describeFailure` for each `kind` has other text than Finnish, `Reason: ` before the unchanged detail, and the same `choice` list; `guideUrl()` in both languages |

- [ ] **Step 2: Run** `npx vitest run src/domain src/ui`. Expected: FAIL.
- [ ] **Step 3: Implement.** Payer texts (`DEFAULT_TEMPLATE`, `DEFAULT_REMINDER`, `DEFAULT_COLLECTION`, `DEFAULT_BUTTON_LABEL`) and `slugify`'s fallback stay where they are, in `ALLOWED`. File type names of the save dialog move too. `defaultSalesPoint` finds a label with `'tapahtum'` or `'event'`: test `Events` as the second of two sales points; a stored choice is kept.
- [ ] **Step 4: Run** the checks, then the literal comparison of Task 4 step 5 for these files. Expected: PASS, every difference explained.
- [ ] **Step 5: Commit** "Move the texts of Maksulinkit, Vakioviitteet, settings and start to the text files"

### Task 6: Maksuvalvonta and Perintä in both languages

**Files:**
- Create: `src/texts/{fi,en}/{taxman,debts}.ts`, `src/domain/taxman/languages.test.ts`
- Modify: `src/domain/debts.ts`, `src/domain/taxman/{debts,events,index,mapping,match,messages,own-event,payments,registrations}.ts`, `src/ui/taxman/{copy,mapping,results,view}.ts`, `src/ui/debts/{rows,view}.ts`, `src/texts/sources.test.ts`, `docs/wiki/Testing.md`

**Interfaces:** consumes Tasks 1, 4 (`mpCsv` `english`, `ENGLISH_BOOKKEEPING`) and 5 (`texts.common.tools`).

- [ ] **Step 1: Write the failing tests**

| Test | Assertion |
|---|---|
| the same event in both languages | `runTaxman(base())` of `index.test.ts` (move `base` to `taxman/fixtures.ts`): for every registrant the same status, sums and payment ids; the same suggestions, tiers and unmatched payments; the same number of `notices` |
| an English report | the same results with `ENGLISH_BOOKKEEPING`, `customerNameColumn: 'Customer name'` and `paymentIdColumn: 'PSP reference'` |
| payer messages do not change | reminder and collection rendered from `personMessageValues` and `debtMessageValues` are equal in both languages |
| closing a case | the same data in both languages except the resolved note, which is `Paid (Collection)` / `Waived` in English; a note stored in Finnish stays as it is |
| counts in English | `debtHints`, `leftOutNote` and `transferQuestion` with 1 and 2: `1 suggestion`, `2 suggestions`, and the verb agrees |
| the list for the clipboard | `unregisteredTsv` in English has an English header and the same rows |

- [ ] **Step 2: Run** `npx vitest run src/domain src/ui`. Expected: FAIL.
- [ ] **Step 3: Implement.** Words for guessing columns in `mapping.ts` stay, in `ALLOWED`; so do the templates in `settings.ts`. `NOT_MOVED` is now empty: remove it.
- [ ] **Step 4: Run** the checks and the literal comparison. Expected: PASS, every difference explained.
- [ ] **Step 5: Look for texts without ä or ö.** List every string literal in `src/` outside `texts/`, tests and fixtures that has a space or starts with a capital letter, and explain or move each.
- [ ] **Step 6: See it in English.** Put `setLanguage('en')` at the top of `main.ts` for this step only. Go through every view with the files of `npm run help:fixtures`, at 1280 and 390 px: no Finnish except names from the data and what the spec keeps, no cut-off button, print preview included. Remove the line.
- [ ] **Step 7: Wiki.** Testing: `texts.test.ts`, `sources.test.ts` and the `languages.test.ts` files.
- [ ] **Step 8: Commit** "Move Maksuvalvonta's and Perintä's texts to the text files and add them in English"

PR 1 ends here.

---

## PR 2: the choice, the guide and the release

### Task 7: Choosing and changing the language

**Files:**
- Create: `src/services/language.ts`, `src/ui/language-switch.ts`, `src/ui/unsaved.ts`, and a `.test.ts` for each
- Modify: `src/config.ts` (`STORAGE_KEYS.language: 'mph-lang'`), `src/main.ts`, `src/app.ts`, `src/ui/{inline,payment-form,settings-view}.ts`, `src/ui/bookkeeping/view.ts`, `index.html`, `src/styles/components.css`, `docs/kayttoohje.md`, `src/docs.test.ts`, `docs/wiki/{Architecture,Settings}.md`

**Interfaces (produces):**

```ts
// services/language.ts; `storage` is a function because reading window.localStorage can itself throw
export function startLanguage(storage: () => Storage, system: string): Language;   // stores what it inferred
export function storeLanguage(storage: () => Storage, next: Language): boolean;    // false when it cannot be written

// ui/unsaved.ts
export interface Control { readonly type: string; readonly value: string; readonly checked?: boolean }
export function formState(controls: Iterable<Control>): string;    // equal strings: nothing has changed

// ui/language-switch.ts
export interface Unsaved { readonly files: boolean; readonly form: boolean }
export interface ChangeDeps {
  unsaved(): Unsaved;
  ask(question: string): Promise<boolean>;
  settled(): Promise<boolean>;    // waits for the opening of the data and for writes; false when a write has failed
  store(next: Language): boolean;
  tell(message: string): void;    // an error toast
  reload(): void;
}
export function changeLanguage(next: Language, deps: ChangeDeps): Promise<boolean>;
export function initLanguageSwitch(fieldset: HTMLFieldSetElement, deps: ChangeDeps): void;

// app.ts: runApp returns { unsaved(): Unsaved }
// PaymentFormView, SettingsView: hasUnsaved(): boolean;  inline.ts: export function inlineHasUnsaved(): boolean;
// BookkeepingView: hasFiles(): boolean
```

- [ ] **Step 1: Write the failing tests**

`startLanguage`, with a `Storage` made from a `Map`:

| Stored | System | Result |
|---|---|---|
| `mph-lang` = `"en"` and `mph-database-v1` | `fi-FI` | `en` |
| only `mph-database-v1`, or only `mph-mode` | `en-GB` | `fi`, stored |
| nothing | `fi`, `fi-FI`, `FI` | `fi`, stored |
| nothing | `en-US`, `sv-FI`, `fil-PH`, `''` | `en`, stored |
| `mph-lang` = `"sv"` or broken JSON, nothing else | `en-GB` | `en`, stored |
| a second start: nothing, then `mph-database-v1` appears | `en-GB` | `en` both times |
| `storage()` throws, or `setItem` throws | `fi-FI` / `en-GB` | `fi` / `en`, no error |

`changeLanguage`, recording the order of calls:

| Case | Expected |
|---|---|
| nothing unsaved | `settled`, `store`, `reload`; no question; `true` |
| files / form / both | asks `Vaihdetaanko kieli? Lisätyt tiedostot unohdetaan.` / `Vaihdetaanko kieli? Lomakkeen tallentamattomat tiedot katoavat.` / both sentences after the question |
| the answer is no | nothing else is called; `false` |
| `settled` resolves later | `store` and `reload` only after it |
| `settled` gives `false` | `tell('Kieltä ei voi vaihtaa, ennen kuin muutokset on tallennettu.')`; not stored; `false` |
| `store` gives `false` | `tell('Kieltä ei voitu vaihtaa.')`; no reload; `false` |

`formState`: a changed value, a changed tick and a removed row differ; typing and then restoring the old value does not.

- [ ] **Step 2: Run** `npx vitest run src/services src/ui`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `main.ts`, in this order and before `boot`: `setLanguage(startLanguage(() => window.localStorage, navigator.language))`, `fillPage()`, `createStartView`, the switches. `mph-lang` is stored as JSON like `mph-mode`, and the search for old `mph-…` keys leaves it out.
  - `settled` awaits `opening`, then `store.saves.idle()` when there is a store, and returns `saves.status !== 'failed'`. `unsaved` is `{ files: false, form: false }` until `runApp` has returned.
  - `reload`: when the hash starts with `#/ohje`, `history.replaceState(null, '', '#/ohje')` first; then `location.reload()`.
  - The switch is disabled while `changeLanguage` runs, and goes back to `language` when the result is `false`.
  - `files` is `bookkeepingView.hasFiles() || taxmanView.hasFiles()`. `form` is any of: the payment form differs from its state after `setSalesPoints`, `reset`, `load` or a saved link (compare the controls, not `read()`, which changes with the event's data; a hidden payment form counts, because it keeps its values); the settings are shown and `readDraft()` differs from the draft after `open`, or a file has been imported and not saved; an open inline form differs from its first state. Dialogs need nothing: the top bar cannot be used while one is open.
  - Markup: `<fieldset class="segmented segmented--text" id="language-switch">` before the theme switch, legend `Kieli` / `Language`, visible texts `FI` and `EN`, titles `Suomi` and `English` in both languages. Add `FI` and `EN` to the allowed page texts of Task 3. At 400 px the bar stays on one line and the brand is what shortens.
- [ ] **Step 4: Finnish guide.** The top bar's list, "Ensimmäinen käynnistys ja asetukset" (how the language is chosen and changed, and that files are forgotten) and the four new messages; their fragments in `MESSAGES`. Wiki: the key in Settings → Storage keys, and the start order in Architecture → Startup.
- [ ] **Step 5: Run** the checks. Expected: PASS.
- [ ] **Step 6: Check in the browser:** switch from every view; with a file in Kirjanpito, also from the guide; with a half-filled payment link while another view is open; with a changed settings field, a changed colour and an imported file; with an open contact form in Perintä. Peruuta keeps everything and turns the switch back. After saving a form there is no question. The same view opens after the reload. Check the keyboard, a screen reader's name for the switch, and 400 px.
- [ ] **Step 7: Check in the isolated build:** the first start with `-AppleLanguages '(fi)'` and with `'(en)'`, each with an empty home folder. If `navigator.language` does not follow the system, add `src-tauri/Info.plist` with `CFBundleLocalizations` `[fi, en]` and try again; if it still does not, leave the file out and tell the treasurer that a new user has to choose the language. Also: change the language on the start-up error page (database file replaced by a text file), and right after pressing a button that saves; the change must be there after the reload.
- [ ] **Step 8: Commit** "Choose between Finnish and English in the top bar"

### Task 8: Messages in pairs, files in English, and English pictures

**Files:**
- Modify: `src/docs.test.ts`, `docs/kayttoohje.md`, `scripts/help-fixtures.ts`, `docs/wiki/{Testing,Settings}.md`
- Create: `public/ohje/en/*.png` (12 files)

**Interfaces (produces):** `MESSAGES: readonly (readonly [fi: string, en: string])[]`; `npm run help:fixtures -- --lang en [out-dir]`, default folder `./help-fixtures/en`.

- [ ] **Step 1: Write the failing test** "every message fragment is a text of the app": each `fi` fragment is in some text of `renderAll(fi)`, each `en` fragment in one of `renderAll(en)`. The Finnish guide test uses the first of each pair.
- [ ] **Step 2: Run** `npx vitest run src/docs.test.ts`. Expected: FAIL.
- [ ] **Step 3: Pair the fragments,** copying the English from `src/texts/en/`. Shorten a fragment that joins two texts; never change a text to fit the test.
- [ ] **Step 4: Finnish guide.** New section `### Englanninkieliset tiedostot` after "Maksuvalvonta-osio": the table of spec section 4 and its warnings (names are from MobilePay's documentation and not checked against a real report; OP's names are not known; `MSN/Vipps number` is inferred; the field *Tiliotteen selitys*; one language at a time). "Tietojen vienti ja tuonti" tells that the column names come with the file. At the top a link `[In English](https://github.com/jerealeksanteri/kirstunvartija/blob/main/docs/user-guide.md)`. A test checks that every name in `ENGLISH_BOOKKEEPING` and `DEFAULT_BOOKKEEPING.mpColumns` and `.types` is in the section.
- [ ] **Step 5: English fixtures.** Texts of the data set in one table per language in the script: sales points Events, Kiosk, Membership fees; events Christmas party, Sitsit dinner, Spring trip, Autumn cruise; Forms headers ID, Start time, Completion time, Email, Name, Membership, Payer, if different; `Member (15 €)`, `Non-member (20 €)`; settings with `ENGLISH_BOOKKEEPING` and the two Maksuvalvonta columns. Same amounts, dates, people and file names; OP's statement in Finnish. Before the change, keep the CSV and JSON files of a Finnish run; a run after it on the same day gives the same bytes.
- [ ] **Step 6: Take the 12 pictures** as Testing.md tells, with the app and the data in English, into `public/ohje/en/` under the Finnish pictures' names. Take `asetukset.png` again in Finnish too if the top bar shows in it, and every other Finnish picture that shows the top bar. Look at each: invented data only, no Finnish except the statement's own text.
- [ ] **Step 7: Run** the checks. Expected: PASS. Wiki: the English run and folder in Testing, the English names in Settings.
- [ ] **Step 8: Commit** "Pair the guide's messages with the English texts and add English example files"

### Task 9: The English guide's tool chapters

**Files:**
- Create: `docs/user-guide.md`
- Modify: `src/docs.test.ts`

**Interfaces (produces):** the guide with every heading of the Finnish one; chapters from "Messages and how to fix them" on have only their headings until Task 10. In `docs.test.ts`:

```ts
interface Guide { readonly language: Language; readonly text: string; readonly images: string; readonly firstSections: readonly [string, string]; readonly privacy: string; readonly updateHeading: string }
const GUIDES: readonly Guide[];
```

- [ ] **Step 1: Write the failing tests.** The link, image, IBAN, sales point, allowed web page, old name and Ohje link tests run over `GUIDES`. New:
  - both guides have the same sequence of heading levels;
  - both use the same picture file names in the same order, and the English ones are in `../public/ohje/en/`;
  - the first paragraph of each of the five tool chapters has the tool's Finnish name;
  - each guide links to the other one.
- [ ] **Step 2: Run** `npx vitest run src/docs.test.ts`. Expected: FAIL.
- [ ] **Step 3: Write all headings,** then the chapters from the start to `Collection`, with `Files in English` included. Fixed headings: `Why does this app exist?`, `Use your own judgement`, `Payment links`, `Standard references`, `Bookkeeping`, `Payment tracking`, `Collection`, `Messages and how to fix them`, `Privacy`, `Updating from MobilePay Helper`, `The database is damaged or missing`. Rules:
  - every button, field and message is copied from `src/texts/en/`, not translated again;
  - MobilePay's names in English with Finnish in brackets at the first mention in each chapter; OP's columns in Finnish with the meaning in English; names in OP's, Kitsas's and Forms' own windows in English only from a reliable source;
  - the first-start chapter tells to type the column names when the reports are in English;
  - Bookkeeping advises using the language of the association's books when typing voucher lines;
  - every placeholder (`{tapahtuma}` and the others) is explained in English.
- [ ] **Step 4: Compare chapter by chapter** with the Finnish guide: no step, warning or number is missing or added.
- [ ] **Step 5: Run** the checks. Expected: PASS.
- [ ] **Step 6: Commit** "Add the tool chapters of the English user guide"

### Task 10: The rest of the English guide, shown in the app

**Files:**
- Modify: `docs/user-guide.md`, `src/ui/help/view.ts`, `src/docs.test.ts`

- [ ] **Step 1: Write the failing tests:** every English fragment of `MESSAGES` is in the English guide; "opens with why the app exists", "tells where the database is" (the same four paths, and `The database and its copy contain names`) and "is where the start-up error page opens it" run over `GUIDES`, the last with `guideUrl()`; no section of either guide is empty.
- [ ] **Step 2: Run** `npx vitest run src/docs.test.ts`. Expected: FAIL.
- [ ] **Step 3: Write** the chapters from "Messages and how to fix them" to the end, by the rules of Task 9. Each message is quoted exactly as `src/texts/en/` has it.
- [ ] **Step 4: Show it.** `view.ts` renders the guide of `language`.
- [ ] **Step 5: Compare chapter by chapter** as in Task 9, then read the whole guide in the app: contents list, pictures, links between sections, the link to the Finnish guide, and each view's Ohje link.
- [ ] **Step 6: Run** the checks. Expected: PASS.
- [ ] **Step 7: Commit** "Finish the English user guide and show it in the app"

### Task 11: Release 2.2.0

**Files:**
- Modify: `docs/wiki/{Development,Architecture,Glossary}.md`, `README.md`, `.github/pull_request_template.md`, `.github/release-notes.md`, `src/docs.test.ts`, `package.json`, `package-lock.json`

- [ ] **Step 1: Write the failing test:** the release notes have `## In English`, and in it the three file types of the download table, `Kirstunvartija.app` and a link to `docs/user-guide.md`. Run it. Expected: FAIL.
- [ ] **Step 2: Documents.** Development: a new message goes into both text files, both guides and `MESSAGES` as a pair. Architecture → Routing: the guide of the chosen language. Glossary: the English names of the five tools. README: both languages, the English names and guide. Pull request template: `docs/user-guide.md` beside `docs/kayttoohje.md`.
- [ ] **Step 3: Release notes.** `## Päivitys versioon 2.2.0` first: English can be chosen in the top bar, the app stays in Finnish, no data changes. `## In English` last: what is new, which file to download, how to open the app the first time.
- [ ] **Step 4: Version.** `npm version 2.2.0 --no-git-tag-version`. Take the next free number if 2.2.0 has been released meanwhile (`git fetch --tags && git tag`).
- [ ] **Step 5: Run** the checks. Expected: PASS.
- [ ] **Step 6: Walk through the isolated build in both languages** with the example files: a whole Kirjanpito month to the downloads, a Maksuvalvonta event, a case in Perintä, export and import, printing the page, the start-up error page and its guide link. The two cleaned statements are the same bytes (`cmp`).
- [ ] **Step 7: Commit** "Prepare release 2.2.0 with Finnish and English"
- [ ] **Step 8: Hand over.** Give the treasurer the list "Tarkistus ennen julkaisua" of spec section 7. The release waits for it.

# Documentation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- Add an offline, in-app Finnish user guide at `#/ohje`, rendered from `docs/kayttoohje.md`.
- Add an English technical wiki in `docs/wiki/`, published to the GitHub wiki by CI.
- Add tests that keep both honest.

**Architecture:**
- `docs/kayttoohje.md` is imported as raw text at build time and rendered with `marked`.
- Small pure helpers convert GitHub-style anchors and image paths into app routes and paths, so the same Markdown works on GitHub and in the app.
- A new help view and route plug into the existing hash router.
- The wiki is plain Markdown pages. A self-contained workflow syncs them to `<repo>.wiki.git`.

**Tech Stack:** Vite 8, TypeScript strict, Vitest (node), Tauri 2. New dependency: `marked` (exact version pin). New dev dependency: `tsx` (exact pin, for the fixture script).

**Spec:** `docs/superpowers/specs/2026-12-17-documentation-design.md`. Main spec for app behaviour: `docs/superpowers/specs/2026-12-16-mobilepay-helper-design.md`.

**Start condition:** the `voucher-attachment` branch is merged into `main`. Branch from the updated `main`.

## Global Constraints

- **Commits:** no trailers. The author is the repo-local git config; never override it. Use plain sentence-style messages.
- **Public repo:** no real organisation data in the guide, wiki, screenshots or fixtures.
  - Allowed sales points: `12345`, `23456`, `34567`. Merchant id: `100000`. Customer: `Testi Asiakas`.
  - Use only the well-known test IBAN `FI21 1234 5600 0007 85` and invented amounts and names.
- **Languages:** the user guide is in Finnish, clear and short. The wiki is in English.
  - Finnish domain terms stay in Finnish in the wiki. Link each term's first occurrence on a page to `Glossary.md#<term>`.
- **Offline:** the guide must render with no network. No remote fonts, images or scripts.
- **Links:**
  - Guide: internal links are `(#heading-id)` and images are `../public/ohje/<name>.png`.
  - Wiki: page links are `Page-Name.md[#anchor]`, links to source code are absolute GitHub URLs, and images are `images/<name>.png`.
- **Checks:** `npm run typecheck && npm test && npm run build` must pass at every commit.
- **UI:** reuse the existing classes and icons. Light and dark mode. Works at 390 px.

## Review Focus

1. **Bookkeeper's Helper → guide → back.** The dropped files and results are still there. Any other navigation still clears them → manual check in Task 1.
2. **A heading with Finnish letters and punctuation**, e.g. "Mitä tehdä, kun summat eivät täsmää?". The slug matches GitHub's, so the same link works on GitHub and in the app → test in Task 1.
3. **A wiki link with an anchor**, `Settings.md#defaults`. After the publish rewrite it becomes `Settings#defaults`, and absolute `https://…/x.md` links are untouched → test in Task 5.
4. **A new user-facing message added later without updating the guide.** The coverage test fails → test in Task 3.
5. **A screenshot or fixture that accidentally contains a real-looking sales point number.** The real-data test fails → test in Task 3.

---

### Task 1: Help view, route and rendering

**Files:**
- Create:
  - `src/ui/help/render.ts`, `src/ui/help/render.test.ts`
  - `src/ui/help/view.ts`
  - `docs/kayttoohje.md` (a skeleton with the eight top-level sections from the spec, each with one placeholder sentence)
- Modify:
  - `package.json` and lockfile: add `marked`, exact version
  - `src/routing.ts`, `src/routing.test.ts`
  - `src/main.ts`, `index.html`
  - `src/styles/components.css`, `src/styles/print.css`
  - `src/config.ts` (add `APP_VERSION`), `vite.config.ts` (only if needed to expose the version)

**Interfaces:**
- Produces:
  ```ts
  // src/routing.ts
  export type Route = … | { view: 'help'; section: string | null };
  // '#/ohje' → { view: 'help', section: null }; '#/ohje/<id>' → { view: 'help', section: '<id>' }

  // src/ui/help/render.ts (pure; no DOM)
  /** GitHub's heading-anchor rule: lower-case, drop punctuation except '-' and '_', spaces → '-', keep letters incl. å ä ö, digits. Duplicates get -1, -2 … */
  export function headingSlug(text: string, seen?: Map<string, number>): string;
  export interface RenderedHelp { readonly html: string; readonly toc: readonly { readonly id: string; readonly text: string; readonly level: 2 | 3 }[] }
  /** Markdown → HTML: headings get ids (headingSlug); '#id' links → '#/ohje/id'; '../public/ohje/x.png' → 'ohje/x.png'; external http(s) links get data-external. */
  export function renderHelp(markdown: string): RenderedHelp;

  // src/config.ts
  export const APP_VERSION: string; // from package.json at build time
  ```
- `src/ui/help/view.ts`: `createHelpView(): { open(section: string | null): void }`.
  - It renders once and shows the version line "MobilePay Helper, versio <APP_VERSION>", the table of contents and the content.
  - It scrolls to `section` or to the top.
  - It routes clicks on `[data-external]` links through `openExternal`, like main.ts does.

Rules:
- **Topbar:** add a "Käyttöohje" link (`#/ohje`) to `.topbar__actions` before the settings link. Below 520 px show only the icon, with `aria-label`. Add a `help`/`book` icon to the sprite if none fits.
- **Start menu:** add a third `.menu-card` "Käyttöohje" with the sentence "Näin teet kuukauden kirjanpidon ja maksulinkit – myös vianmääritys."
- **Tool pages:**
  - Link Generator's page head gets a small "Ohje" link to `#/ohje/link-generator`.
  - Bookkeeper's Helper's page head gets one to `#/ohje/bookkeepers-helper`.
  - These ids must match the guide headings "Link Generator" and "Bookkeeper's Helper". Check them in the Task 3 link test.
- **main.ts:**
  - The route `help` shows `#help-view` and sets `document.title` "Käyttöohje · MobilePay Helper".
  - Leaving Bookkeeper's Helper for `help` must **not** call `bookkeepingView.close()`. Every other route change still does.
  - The topbar tool label is hidden on the help view.
- **Print:** the help view prints its content without the topbar or table of contents links.

- [ ] **Step 1: Write the failing tests.**
  - `routing.test.ts`: `parseRoute('#/ohje')` → `{ view: 'help', section: null }`, and `parseRoute('#/ohje/tammikuu')` → `{ view: 'help', section: 'tammikuu' }`.
  - `render.test.ts`:
    - `headingSlug('Mitä tehdä, kun summat eivät täsmää?')` → `'mitä-tehdä-kun-summat-eivät-täsmää'`.
    - `headingSlug("Bookkeeper's Helper")` → `'bookkeepers-helper'`.
    - Duplicate headings → `x`, `x-1`.
    - `renderHelp('## A\n[x](#a)\n![k](../public/ohje/k.png)\n[w](https://example.com)')`:
      - the html contains `id="a"`, `href="#/ohje/a"`, `src="ohje/k.png"`, and an external link with `data-external`;
      - toc is `[{ id: 'a', text: 'A', level: 2 }]`.
    - `APP_VERSION` equals the `version` in package.json (read via `?raw` import and `JSON.parse`).
- [ ] **Step 2: Run** `npx vitest run src/routing.test.ts src/ui/help/render.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Install `marked` with an exact version. Use a custom renderer for headings, links and images, and keep the rendering pure in `render.ts`. Import the guide with `import guide from '../../../docs/kayttoohje.md?raw'`.
- [ ] **Step 4: Verify in the browser** (dev server `npx vite --port 5174 --strictPort`, stopped afterwards):
  - The topbar link, the menu card and both tool links work.
  - The version shows.
  - TOC links scroll.
  - Bookkeeper's Helper → guide → back keeps the files and results; Bookkeeper's Helper → menu clears them.
  - Check light and dark mode at 390 px.
- [ ] **Step 5: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 6: Commit:** "Add the in-app user guide view".

### Task 2: Help fixtures and screenshots

**Files:**
- Create:
  - `scripts/help-fixtures.ts`
  - `public/ohje/*.png` (5–8 screenshots)
- Modify: `package.json` (dev dependency `tsx`, exact pin; script `"help:fixtures": "tsx scripts/help-fixtures.ts"`)

**Interfaces:**
- Consumes: `src/domain/bookkeeping/fixtures.ts` (`opCsv`, `mpCsv`, `ledger`, `mobilePayRef`).
- Produces: `npm run help:fixtures -- <out-dir>` writes a realistic month into `<out-dir>`, defaulting to `./help-fixtures/`, which is added to `.gitignore`.
  - Files: `tiliote.csv` (OP, with ordinary rows plus the MobilePay settlements of three sales points) and `mobilepay-raportti.csv` (one combined report).
  - The data includes references 1834/1821, a few payments without a reference and one refund.
  - Also write `mobilepay-raportti-kesken.csv`, which starts mid-period, for the blocked-download screenshot.

- [ ] **Step 1: Write the script.** No test is needed beyond running it.
- [ ] **Step 2: Run it.**
  - Confirm the files load in Bookkeeper's Helper with the gate open, all settlements "Täsmää" and the attachments available.
  - Confirm the `-kesken` variant blocks the download.
- [ ] **Step 3: Take the screenshots.** Use Playwright on the dev server, light theme, 1280×800, cropped to the relevant area:
  - `aloitusvalikko.png`, `asetukset.png`, `link-generator.png`
  - `kirjanpito-tiedostot.png`, `kirjanpito-yhteenveto.png`, `kirjanpito-myyntipaikka.png`, `kirjanpito-estetty.png`
  
  Seed the settings with the fake organisation (name "Esimerkkiyhdistys ry", the test IBAN, sales points 12345 "Tapahtumat", 23456 "Kioski", 34567 "Jäsenmaksut").
  
  Playwright may only write inside its allowed roots. If the worktree is not one of them, save to an allowed directory and copy the files into `public/ohje/`.
- [ ] **Step 4: Optimise the screenshots.** Each PNG is ≤ 1280 px wide and ideally < 200 KB (`sips -Z 1280`, or the equivalent on macOS).
- [ ] **Step 5: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 6: Commit:** "Add help fixtures and screenshots made from invented data".

### Task 3: User guide content and its tests

**Files:**
- Modify:
  - `docs/kayttoohje.md` (full content)
  - `src-tauri/capabilities/default.json` (opener allow-list: add only the external URLs the guide links to, incl. `https://github.com/jerealeksanteri/mobilepay-helper/*` for Issues and the licence)
  - The MIT `LICENSE` (Copyright (c) 2026 Jere Niemi) already exists; section B links to it at `https://github.com/jerealeksanteri/mobilepay-helper/blob/main/LICENSE` and says the software is provided as is, without warranty.
- Create: `src/docs.test.ts`

**Content:** in Finnish, with sections exactly as in the spec "Käyttöohje → Sisältö".
- Open with section A, "Miksi tämä sovellus on olemassa?", and section B, "Käytä omalla harkinnalla".
- Section B is a Markdown blockquote. `renderHelp` turns a blockquote into the styled notice box (`.callout`). Add this to Task 1's renderer and its test, or do it here with its own test.
- Section B links to the licence (`LICENSE` on GitHub) and to the Issues page. It also links to a short "Kirjanpito käsin" section.
- Then come the eight sections.
- Use the screenshots from Task 2.
- The message section quotes every user-facing message verbatim. Collect them by reading the Finnish strings in:
  - `src/domain/bookkeeping/*.ts`
  - `src/ui/bookkeeping/*.ts`
  - `src/ui/settings-view.ts`
  - `src/domain/settings.ts`
  - `src/domain/bookkeeping/settings.ts`
  
  For each message give its meaning and how to fix the situation.
- The guide must work for someone who has never opened the app.

**Tests (`src/docs.test.ts`; read files via `?raw` / `import.meta.glob`, no Node APIs):**
- `it('covers every user-facing message')`: a `MESSAGES` array of stable fragments, one per message, must each appear in `docs/kayttoohje.md`. Include at least:
  - `'alkaa kesken tilitysjakson'`
  - `'jota ei löydy raporteista'`
  - `'ei vastaa tiliotetta'`
  - `'Raportista puuttuu Viesti-sarake'`
  - `'Tuntematon tiedosto'`
  - `'puuttuu sarake'`
  - `'Vain yksi tiliote kerrallaan'`
  - `'Saldo ei täsmää'`
  - `'raporttien väliin jää aukko'`
  - `'Rivien järjestystä ei voi päätellä'`
  - `'Näyttää MobilePay-tilitykseltä'`
  - `'Tuntematon rivityyppi'`
  - `'Saldo oli negatiivinen'`
  - `'ei ole vielä tilitetty'`
  - `'muilta kuukausilta'`
  - `'päällekkäistä riviä'`
  - `'Raportit ovat eri muodossa'`
  - `'Tiedostoa ei voitu lukea'`
  - `'Puhdistettua tiliotetta ja tositerivejä ei voi ladata'`
  
  Add any others found in the code.
- `it('opens with why the app exists and the use-at-your-own-judgement notice')`:
  - the first two `##` headings are "Miksi tämä sovellus on olemassa?" and "Käytä omalla harkinnalla";
  - the second section contains a blockquote and links to the Issues page.
- `it('has working internal links and images')`:
  - every `(#id)` matches a heading slug (`headingSlug`);
  - every `../public/ohje/x.png` exists (`import.meta.glob('../public/ohje/*.png')`);
  - the ids `link-generator` and `bookkeepers-helper` exist.
- `it('contains no real-looking sales point numbers')`:
  - in the guide and in every `docs/wiki/*.md`, every 5–6 digit number that looks like a sales point is in the allowed set;
  - the test IBAN is the only IBAN;
  - the pattern and the allow-list are documented in the test.
  - Note: the wiki pages may not exist yet in this task. The test then simply finds none; Task 4 adds them.

- [ ] **Step 1: Write the tests.** Run `npx vitest run src/docs.test.ts`. Expected: FAIL (the skeleton lacks the messages).
- [ ] **Step 2: Write the guide.**
- [ ] **Step 3: Run** the same command. Expected: PASS.
- [ ] **Step 4: Verify in the browser.** Read the whole guide in the app:
  - every link works;
  - the images show;
  - the printed version is readable.
- [ ] **Step 5: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 6: Commit:** "Write the user guide".

### Task 4: Technical wiki pages

**Files:**
- Create: `docs/wiki/`, containing:
  - `Home.md`, `Glossary.md`, `Architecture.md`, `File-Formats.md`, `Recognition-Rules.md`, `Settlements-and-Reconciliation.md`
  - `Download-Gate.md`, `Byte-Exact-Outputs.md`, `Settings.md`, `Testing.md`, `Build-and-Release.md`, `When-Formats-Change.md`, `Development.md`, `_Sidebar.md`
  - `images/` (only if a diagram or screenshot is needed; diagrams may be Mermaid code blocks instead, which GitHub renders in both places)
- Modify: `src/docs.test.ts` (add the wiki link test)

**Content:** as in the spec "Tekninen wiki → Sivut", in English.
- **Home:** starts with the overwrite warning, verbatim from the spec.
- **Glossary:** has one `### term` heading per Finnish term, and the other pages link to those headings.
- **File-Formats:** cites its sources as links:
  - the Vipps MobilePay developer documentation pages on the settlement report and entry types (find and verify the URLs);
  - the Kitsas documentation (https://kitsas.fi/docs/);
  - the observed column lists from the spec.
  
  No real data.
- **Development:** contains these rules:
  - documentation is updated in the same PR as the feature;
  - a new user-facing message goes into the guide and into `MESSAGES` in `src/docs.test.ts`;
  - no real data;
  - no commit trailers.
- **Facts:** derive them from the code and the specs, not from memory. Every rule, default value and message must match the code at HEAD.

- [ ] **Step 1: Write the wiki link test** in `src/docs.test.ts`: every relative `X.md` or `X.md#anchor` link in `docs/wiki/*.md` names an existing page. Every `images/…` reference exists.
- [ ] **Step 2: Write the pages.**
- [ ] **Step 3: Run** `npx vitest run src/docs.test.ts`. Expected: PASS. The real-data test now also covers the wiki.
- [ ] **Step 4: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 5: Commit:** "Write the technical wiki".

### Task 5: Wiki publishing, PR template, README and spec update

**Files:**
- Create:
  - `.github/workflows/wiki.yml`
  - `scripts/wiki-links.sh`, which rewrites links for the wiki and is called by the workflow
  - `scripts/wiki-links.test.sh` (or a Vitest test that runs the same `sed` expressions in TypeScript; pick one and document it on the Testing page)
  - `.github/pull_request_template.md`
- Modify:
  - `README.md` (short version: what it is, download, first-launch warnings, and links to the guide and the wiki; the development section collapses to a link to the wiki Development page)
  - `docs/superpowers/specs/2026-12-16-mobilepay-helper-design.md`, section "Tila ja yksityisyys": data survives a trip to the guide; any other navigation clears it
  - `docs/wiki/Build-and-Release.md`: how to create `WIKI_TOKEN` if `GITHUB_TOKEN` is refused

**wiki.yml:**
- **Triggers:** `push` to `main` with `paths: ['docs/wiki/**', 'scripts/wiki-links.sh', '.github/workflows/wiki.yml']`, and `workflow_dispatch`.
- **Permissions:** `contents: write`.
- **Concurrency:** group `wiki`.
- **Steps:**
  1. `actions/checkout@v5`.
  2. Clone the wiki: `git clone https://x-access-token:${TOKEN}@github.com/${{ github.repository }}.wiki.git wiki`, with `TOKEN: ${{ secrets.WIKI_TOKEN || github.token }}`.
  3. Sync: `rsync -a --delete --exclude .git docs/wiki/ wiki/`.
  4. Rewrite links: `bash scripts/wiki-links.sh wiki`, which removes `.md` from relative page links (`](Page.md)` → `](Page)`, `](Page.md#a)` → `](Page#a)`) and leaves `http(s)://`, `images/` and `mailto:` alone.
  5. If `git -C wiki status --porcelain` is non-empty, commit as `github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>` with the message `Publish wiki from ${{ github.sha }}`, then push.

- [ ] **Step 1: Write the link-rewrite test** with these cases:
  - `[a](Settings.md)` → `[a](Settings)`
  - `[a](Settings.md#defaults)` → `[a](Settings#defaults)`
  - `[a](https://x/y.md)` unchanged
  - `![i](images/x.png)` unchanged
  - `[a](Glossary.md#tilitys)` → `[a](Glossary#tilitys)`
- [ ] **Step 2: Implement** the script and the workflow. Write the PR template and the README changes. Update the main spec.
- [ ] **Step 3: Lint the workflow** with `npx --yes action-validator .github/workflows/wiki.yml` if available. Otherwise review it carefully. Run `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 4: Commit:** "Publish the wiki from the repository and add a PR template".
- [ ] **Step 5: After merge, done by the controller with the user's go-ahead:**
  1. Confirm the `wiki` workflow run succeeded.
  2. Open the wiki: Home shows the warning, and the sidebar, page links, anchors and images work.
  3. If the push was refused, tell the user to create `WIKI_TOKEN` as documented, then re-run with `workflow_dispatch`.

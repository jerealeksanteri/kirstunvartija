# MobilePay Helper

MobilePay Helper bundles two tools for associations (yhdistykset): a payment-link tool (MobilePay payment links, QR codes and e-mail-ready payment instructions) and a bookkeeping aid that turns MobilePay reports and a bank statement into settlement summaries. Works for any organisation: on first launch it asks for the association's details and MobilePay sales points.

Everything (settings and saved links) is stored in the browser's localStorage only. Nothing is sent anywhere. Files dropped into the Bookkeeper's Helper are handled only in memory (see below).

## Features

- **First-launch setup:** association name, IBAN (checksum-validated), optional BIC, and your MobilePay sales points (name + short number).
- **Payment links:** amount, event, due date and a reference number with check-digit validation; QR code (preview + PNG download).
- **Payment instructions:** bilingual (FI/EN) by default. They copy as formatted e-mail (Gmail/Outlook) with a plain-text fallback.
- **Custom instruction template (optional):** placeholders, simple formatting, and a live preview. Edit under *Asetukset → Maksuohjepohja*.
- **Themes:** seven accent colour packs, plus light/dark mode (top bar).
- **Bookkeeper's Helper:** cleans the monthly bank statement and settles MobilePay reports (see below).
- **Backup:** export/import settings as a JSON file, e.g. to hand over to the next treasurer.

## Bookkeeper's Helper

A second tool for the treasurer or bookkeeper. Drop in the month's OP bank statement and the MobilePay settlement reports, and it produces:

- the bank statement with the MobilePay settlement rows removed, ready to import into Kitsas;
- per-sales-point totals, split by vakioviite (standard reference), with balanced voucher lines;
- a reconciliation of every settlement against the statement;
- in January, the previous-year portion of the settlements;
- a per-sales-point attachment (CSV) with the original report rows of this statement's settlements, to be attached to the voucher in Kitsas.

Downloads stay blocked until every removed statement row has a matching voucher line, so nothing slips through unbooked.

**What to export**

- **OP:** the account statement for the month, as CSV.
- **MobilePay:** the reports from the MobilePay portal, as CSV. Select *Henkilökohtaiset tiedot* (personal details) when exporting, otherwise the Viesti column (the vakioviite) is missing and the split cannot be made. Any date range that covers the month works (e.g. year to date). Use one combined file or one file per sales point.

**Privacy:** files are processed only in memory and forgotten when you leave the page. Nothing is uploaded. The voucher attachment you can download contains payers' names and phone-number fragments, so store it only as part of the bookkeeping records.

The recognition rules and column names live under *Asetukset → Kirjanpito*. Change them only if OP or MobilePay change their file formats.

## Download

Installers for macOS (Apple Silicon and Intel), Windows and Linux are on the [Releases page](https://github.com/jerealeksanteri/mobilepay-helper/releases/latest).

The builds are not signed with paid developer certificates, so the first launch shows a warning:

- **macOS:** open the app once, dismiss the warning, then choose *System Settings → Privacy & Security → Open Anyway*. If macOS says the app is damaged, run `xattr -cr "/Applications/MobilePay Helper.app"`.
- **Windows:** in the SmartScreen dialog, choose *More info → Run anyway*.
- **Linux:** make the AppImage executable (`chmod +x`), or install the `.deb` / `.rpm`.

## Development

Requires Node.js 22+. The desktop app also needs [Rust](https://rustup.rs) and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS.

```sh
npm install
npm run dev            # web version with hot reload (http://localhost:5173)
npm run desktop:dev    # desktop app with hot reload
npm test               # unit tests (Vitest)
npm run build          # type-check + web build into dist/
npm run desktop:build  # desktop installer for this OS into src-tauri/target/release/bundle/
```

The web build (`dist/`) is a plain static site with relative paths and can be hosted anywhere. It does not work when opened straight from disk (`file://`), because browsers block ES modules there.

## Releasing

```sh
npm version patch        # or minor / major: bumps package.json, commits and tags vX.Y.Z
git push --follow-tags   # the tag starts the Release workflow
```

[`.github/workflows/release.yml`](.github/workflows/release.yml) runs the tests, builds macOS (universal), Linux and Windows in parallel, and publishes the release once all three succeed. The version comes from `package.json` only. Running the workflow manually from the Actions tab builds a draft release for testing.

## Instruction template syntax

| Syntax | Result |
|---|---|
| `{tapahtuma}` `{summa}` `{erapaiva}` `{viite}` `{linkki}` `{saaja}` `{tilinumero}` `{bic}` | Values |
| `{painike: Maksa MobilePaylla}` | MobilePay button (plain text: "label: link") |
| `# Otsikko` / `## Väliotsikko` | Heading / sub-heading |
| `**teksti**` | Bold |
| `- Nimi: arvo` | Row in a two-column details table |
| `> teksti` | Small grey note |
| `---` | Divider |
| `[ … ]` | Shown only when every placeholder inside has a value |

A line whose placeholder is empty (e.g. no due date) is left out automatically.

## Structure

```
index.html                 Static markup (app view + settings view) and icon sprite
src/
  main.ts                  Entry point: state, routing (#/ and #/asetukset), wiring
  config.ts                App constants (name, MobilePay URL, storage keys)
  domain/                  Pure logic, no DOM; covered by unit tests
    amount.ts              Parse "12,50 €" → 12.5
    reference.ts           Reference-number (viitenumero) check-digit validation
    iban.ts                IBAN and BIC validation / formatting
    payment.ts             Draft validation → Payment + MobilePay URL
    template.ts            Instruction template engine → plain text + e-mail HTML
    instructions.ts        Payment + settings → instructions
    settings.ts            Settings model, validation, import/export format
  domain/bookkeeping/      Bookkeeper's Helper logic: CSV parsing, statement cleaning, settlements, reconciliation
    accents.ts             Accent colour packs
    format.ts              Number, date and file-name formatting
  services/                Browser APIs behind small wrappers
    storage.ts             localStorage: settings, light/dark mode, saved links
    clipboard.ts           Plain and rich (HTML) copy, with fallbacks
    qr.ts                  QR as SVG (preview) and PNG
    files.ts               File picker (import)
    platform.ts            Browser vs. desktop: save dialogs, opening links
  ui/                      One module per part of the page
  ui/bookkeeping/          Bookkeeper's Helper view, cards and results
    settings-view.ts       Settings page and first-launch setup
    payment-form.ts        "Maksun tiedot" form
    summary.ts             "Yhteenveto" panel
    instructions.ts        "Maksuohje" panel
    saved-list.ts          "Tallennetut linkit" table
    appearance.ts          Accent colour, light/dark mode, favicon
    toast.ts, dom.ts
  styles/
    tokens.css             All colours, radii and shadows (light + dark)
    base.css, layout.css, components.css, print.css
src-tauri/                 Desktop app (Tauri 2): window, bundle and icon config, plugin permissions
.github/workflows/         CI (tests on every push) and Release (desktop builds on version tags)
```

Data flows one way: any form change → `validateDraft()` → every view re-renders from the result.

## License

MIT © 2026 Jere Niemi. See [LICENSE](LICENSE). The software is provided "as is", without warranty of any kind: check the results before you book them, and the responsibility for the bookkeeping stays with the bookkeeper.

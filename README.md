# Kirstunvartija

Kirstunvartija ("keeper of the chest") bundles five tools for associations (yhdistykset): a payment-link tool (MobilePay payment links, QR codes and e-mail-ready payment instructions), a list of standard references (vakioviitteet) and their events, a bookkeeping aid that turns MobilePay reports and a bank statement into settlement summaries, a payment tracker that checks which event registrants have paid, and a list of the people whose payment is still expected. Works for any organisation: on first launch it asks for the association's details and MobilePay sales points.

The app and its user guide are in **Finnish and English**. The language is chosen in the top bar. This page uses the Finnish names of the tools:

| Finnish | English |
|---|---|
| Maksulinkit | Payment links |
| Vakioviitteet | Standard references |
| Kirjanpito | Bookkeeping |
| Maksuvalvonta | Payment tracking |
| Perintä | Collection |

Everything (settings, vakioviitteet, events, saved links, Maksuvalvonta's manual decisions and Perintä's cases) is stored in a local database on your computer only. Nothing is sent anywhere. Files dropped into Kirjanpito and Maksuvalvonta are handled only in memory (see below).

## Features

- **First-launch setup:** association name, IBAN (checksum-validated), optional BIC, and your MobilePay sales points (name + short number).
- **Maksulinkit (Payment links):** choose the event and the amount; the name, due date and reference number come from the event. QR code (preview + PNG download).
- **Vakioviitteet (Standard references):** reference numbers with check-digit validation, and their events from year to year. The same reference can be used again for next year's event.
- **Payment instructions:** bilingual (FI/EN) by default. They copy as formatted e-mail (Gmail/Outlook) with a plain-text fallback.
- **Custom instruction template (optional):** placeholders, simple formatting, and a live preview. Edit under *Asetukset → Maksuohjepohja* (*Settings → Payment instruction template*).
- **Two languages:** Finnish and English, the user guide included. The messages to payers do not depend on the choice.
- **Themes:** seven accent colour packs, plus light/dark mode (top bar).
- **Kirjanpito (Bookkeeping):** cleans the monthly bank statement and settles MobilePay reports (see below).
- **Maksuvalvonta (Payment tracking):** checks which of an event's registrants have paid (see below).
- **Perintä (Collection):** remembers whose payment you are waiting for and when you contacted them (see below).
- **Hand-over:** export/import settings, vakioviitteet, events and links as one JSON file, e.g. for the next treasurer. Open collection cases are not in it. A full backup is a copy of the database file ([where it is](docs/user-guide.md#privacy)).

## Kirjanpito

A tool for the treasurer or bookkeeper. Drop in the month's OP bank statement and the MobilePay settlement reports, and it produces:

- the bank statement with the MobilePay settlement rows removed, ready to import into Kitsas;
- per-sales-point totals, split by vakioviite (standard reference), with balanced voucher lines;
- a reconciliation of every settlement against the statement;
- in January, the previous-year portion of the settlements;
- a per-sales-point attachment (CSV) with the original report rows of this statement's settlements, to be attached to the voucher in Kitsas.

Downloads stay blocked until every removed statement row has a matching voucher line, so nothing slips through unbooked.

**What to export**

- **OP:** the account statement for the month, as CSV.
- **MobilePay:** the reports from the MobilePay portal, as CSV. Select *Henkilökohtaiset tiedot* (*Personal information*) when exporting, otherwise the Viesti column (the vakioviite) is missing and the split cannot be made. Any date range that covers the month works (e.g. year to date). Use one combined file or one file per sales point.

**Privacy:** files are processed only in memory and forgotten when you leave the page. Nothing is uploaded. The voucher attachment you can download contains payers' names and phone-number fragments, so store it only as part of the bookkeeping records.

The recognition rules and column names live under *Asetukset → Kirjanpito* (*Settings → Bookkeeping*). Change them if OP or MobilePay change their file formats, or if you download MobilePay's reports in English ([how](docs/user-guide.md#files-in-english)).

## Maksuvalvonta

A tool for checking event payments. The events come from Vakioviitteet and their prices from the payment links. When a vakioviite has an event every year, the payment date tells which one a payment belongs to. Drop in the MS Forms registration export (XLSX), the MobilePay report and the OP statement for the period shown, and it lists per event:

- who has paid, with only certain name matches assigned automatically;
- suggestions for the treasurer to accept or reject;
- who has not paid, and payments without a registration;
- amount deviations (too little, double, several times, too much).

It gives copyable BCC lists and reminder and collection messages from editable templates. When an event is done, mark it checked.

**Privacy:** files are processed only in memory. The treasurer's manual decisions contain names, so they are stored in the local database until the event is marked checked, and then deleted. They are never included in the exported file, but a copy of the database contains them.

See the user guide ([Payment tracking](docs/user-guide.md#payment-tracking), in the app *User guide*) and the wiki page [Payment tracking](https://github.com/jerealeksanteri/kirstunvartija/wiki/Payment-Tracking).

## Perintä

A list of the people whose payment you are still waiting for. Move an unpaid or partly paid registrant there from Maksuvalvonta, one at a time or the whole list. A case stays when the event is marked checked. For each case you can:

- see the person, the event, the reference and the missing amount without any files, and copy them to look for the payment;
- record contacts (reminder, collection or other), and see who has been silent the longest;
- copy a reminder or collection message, and e-mail addresses for several people at once;
- change the amount after a part payment, and add a note.

When the payment has come, or you give up on it, close the case. The case, its contacts and its note are then deleted, and this cannot be undone. If the event's registration file is open in Maksuvalvonta, you can also tick **Merkitse myös selvitetyksi Maksuvalvonnassa** (*Also mark as resolved in Payment tracking*; on by default when you give up on the payment). Maksuvalvonta then keeps the person's identifier, usually the e-mail but sometimes the Forms response number or the name, until the event is marked checked.

**Privacy:** only the people you move there are stored, in the local database, until you close the case; the tick described above keeps the identifier longer. They are never included in the exported file, so settle the open cases before the treasurer changes. A copy of the database contains them.

## Download

Installers for macOS (Apple Silicon and Intel), Windows and Linux are on the [Releases page](https://github.com/jerealeksanteri/kirstunvartija/releases/latest).

Updating from 2.0.0? After you open 2.1.0, an older version can no longer open the data.

Updating from 1.x? The data moves into the database when you open the new version for the first time. Do not use the old version after that: changes made there do not move ([instructions](docs/user-guide.md#updating-to-version-200)).

Updating from MobilePay Helper 1.2.0 or earlier? The data carries over, but read [the update instructions](docs/user-guide.md#updating-from-mobilepay-helper) before you remove the old app.

The builds are not signed with paid developer certificates, so the first launch shows a warning:

- **macOS:** open the app once, dismiss the warning, then choose *System Settings → Privacy & Security → Open Anyway*. If macOS says the app is damaged, run `xattr -cr "/Applications/Kirstunvartija.app"`.
- **Windows:** in the SmartScreen dialog, choose *More info → Run anyway*.
- **Linux:** make the AppImage executable (`chmod +x`), or install the `.deb` / `.rpm`.

## Documentation

- **User guide:** in the app under *Käyttöohje* / *User guide* (top bar), in the chosen language, or here: [in Finnish](docs/kayttoohje.md), [in English](docs/user-guide.md).
- **Technical documentation (English):** the [wiki](https://github.com/jerealeksanteri/kirstunvartija/wiki), generated from [docs/wiki/](docs/wiki/): architecture, file formats, reconciliation rules, testing, building and releasing.

## Development

Requires Node.js 22.13+. The desktop app also needs [Rust](https://rustup.rs) and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
npm install
npm run dev            # browser preview with hot reload (http://localhost:5173); saves nothing
npm run desktop:dev    # desktop app with hot reload
npm test               # unit tests (Vitest)
npm run build          # type-check + web build into dist/
```

The browser build is only for development: it has no database, and the data disappears when the tab is closed. Never start a release build on a computer with real data ([Testing](https://github.com/jerealeksanteri/kirstunvartija/wiki/Testing)).

Rules, releasing and the code structure are on the wiki pages [Development](https://github.com/jerealeksanteri/kirstunvartija/wiki/Development) and [Build and release](https://github.com/jerealeksanteri/kirstunvartija/wiki/Build-and-Release). Update both user guides and the wiki in the same pull request as the feature.

## License

MIT © 2026 Jere Niemi. See [LICENSE](LICENSE). The software is provided "as is", without warranty of any kind: check the results before you book them, and the responsibility for the bookkeeping stays with the bookkeeper.

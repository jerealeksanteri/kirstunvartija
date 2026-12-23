/**
 * Keeps the user guides (docs/kayttoohje.md, docs/user-guide.md) and the wiki (docs/wiki/*.md) in step with the app:
 * every user-facing message is explained, internal links and images resolve, and no real-looking data slips into the
 * public repo.
 */
import { afterEach, describe, expect, it } from 'vitest';
import guide from '../docs/kayttoohje.md?raw';
import englishGuide from '../docs/user-guide.md?raw';
import page from '../index.html?raw';
import releaseNotes from '../.github/release-notes.md?raw';
import releaseWorkflow from '../.github/workflows/release.yml?raw';
import capabilities from '../src-tauri/capabilities/default.json?raw';
import tauriConf from '../src-tauri/tauri.conf.json?raw';
import { guideUrl } from './config';
import { ENGLISH_BOOKKEEPING } from './domain/bookkeeping/fixtures';
import { DEFAULT_BOOKKEEPING } from './domain/bookkeeping/settings';
import { defaultTaxman } from './domain/taxman/settings';
import { setLanguage, type Language } from './texts';
import { en } from './texts/en';
import { fi } from './texts/fi';
import { renderAll } from './texts/render';
import { headingSlug } from './ui/help/render';
import { pageText } from './ui/page-texts';

const appSources = import.meta.glob<string>(['./**/*.ts', '!./**/*.test.ts', '!./domain/bookkeeping/**'], { query: '?raw', import: 'default', eager: true });
const wiki = import.meta.glob<string>('../docs/wiki/*.md', { query: '?raw', import: 'default', eager: true });
const images = new Set(Object.keys(import.meta.glob('../public/ohje/**/*.png')));
const wikiImages = new Set(Object.keys(import.meta.glob('../docs/wiki/images/*')));
/** Files the wiki may link to on GitHub (keys like '/src/main.ts'); nothing is loaded. */
const repoFiles = Object.keys(
  import.meta.glob(
    ['/*', '/.github/**', '/src/**', '/scripts/**', '/docs/**', '/public/**', '/src-tauri/**', '!/src-tauri/target/**', '!/src-tauri/gen/**'],
    { query: '?url', import: 'default' },
  ),
);

/**
 * A stable fragment of every message the app shows to the user (blocks, warnings, notices, field errors and error
 * toasts), in Finnish and in English. When you add a message to the app, explain it in "Viestit ja niiden korjaaminen"
 * and in "Messages and how to fix them", and add its fragments here. Copy them from `src/texts/`: a fragment avoids the
 * parts that vary (names, dates, amounts) and stays inside one text.
 */
const MESSAGES: readonly (readonly [fi: string, en: string])[] = [
  // Kirjanpito: file list (src/domain/bookkeeping/index.ts, statement.ts, report.ts; src/ui/bookkeeping/view.ts)
  ['Tuntematon tiedosto', 'Unknown file'],
  ['Tarkista sarakkeiden nimet asetuksista', 'Check the column names in the settings'],
  ['Raportista ei löytynyt tilityksiä', 'No settlements were found in the report'],
  ['Asetuksista puuttuu rivityyppi', 'Row type missing from the settings'],
  ['Tarkista rivityypit asetuksista', 'Check the row types in the settings'],
  ['puuttuu sarake', 'Column missing from'],
  ['Tiliotteesta puuttuu sarake', 'Column missing from the bank statement'],
  ['Raportista puuttuu sarake', 'Column missing from the report'],
  ['-sarake, joten maksuja ei voi jakaa vakioviitteille', ' column, so the payments cannot be divided between the standard references'],
  ['ei voi lukea päivämääräksi', 'cannot be read as a date'],
  ['ei voi lukea summaksi', 'cannot be read as an amount'],
  ['Vain yksi tiliote kerrallaan', 'Only one bank statement at a time'],
  ['Korvataanko tiliote', 'Replace the bank statement'],
  ['Tiedostoa ei voitu lukea', 'The file could not be read'],
  ['Lisää OP:n tiliote', 'Add the OP bank statement'],
  ['Lisää MobilePayn raportit', 'Add the MobilePay reports'],
  // Saldo chain (src/domain/bookkeeping/settlements.ts)
  ['Saldo ei täsmää', 'The balance does not add up'],
  ['tiedosto on muokattu tai rivejä puuttuu', 'The file has been edited or rows are missing'],
  ['raporttien väliin jää aukko', 'There is a gap between the reports'],
  ['Rivien järjestystä ei voi päätellä', 'The order of the rows cannot be worked out'],
  // Reconciliation and the download gate (src/domain/bookkeeping/reconcile.ts, index.ts)
  ['alkaa kesken tilitysjakson', 'starts in the middle of a settlement period'],
  ['jota ei löydy raporteista', 'that is not in the reports'],
  ['ei vastaa tiliotetta', 'does not match the bank statement'],
  ['Selvitä ero ennen latausta', 'Find out why before you download'],
  ['ei vastaa tositerivien nettosummaa', 'does not match the net total of the voucher lines'],
  ['Puhdistettua tiliotetta ja tositerivejä ei voi ladata', 'cleaned statement and the voucher lines cannot be downloaded'],
  ['Saldo oli negatiivinen', 'The balance was negative'],
  ['Tilityksessä on tuntematon rivityyppi', 'The settlement has an unknown row type'],
  ['Tuntematon rivityyppi', 'Unknown row type'],
  // Summary (src/ui/bookkeeping/view.ts)
  ['Tiliote kattaa useamman kuukauden', 'The bank statement covers more than one month'],
  ['summa eroaa', 'with a different amount'],
  ['tarkistettava', 'to check'],
  ['ilman raporttia', 'without a report'],
  ['odottaa laajempaa raporttia', 'waiting for a longer report'],
  ['Vaatii toimenpiteen', 'Needs action'],
  ['muilta kuukausilta', 'from other months'],
  ['päällekkäistä riviä', 'duplicate rows'],
  ['muistuttaa MobilePay-tilitystä', 'look like MobilePay settlements'],
  ['saldon täydennys', 'balance top-up'],
  ['Tarkista, että ne on kirjattu oikein', 'booked correctly'],
  ['Selvitä ne ennen kirjaamista', 'before booking'],
  ['ei ole vielä tilitetty', 'have not been settled yet'],
  ['Raportin rivejä ei voitu lukea', 'The rows of the report could not be read'],
  ['Tiedostoa ei voitu tallentaa', 'The file could not be saved'],
  // Reconciliation table and cards (src/ui/bookkeeping/results.ts, cards.ts; src/domain/bookkeeping/attachment.ts)
  ['Ei raportissa', 'Not in the reports'],
  ['Raportti alkaa kesken', 'Report starts mid-period'],
  ['Tilittämättä', 'Not settled yet'],
  ['Näyttää MobilePay-tilitykseltä', 'Looks like a MobilePay settlement'],
  ['katso syy yhteenvedosta', 'See the reason in the summary'],
  ['Raportit ovat eri muodossa', 'The reports are in different formats'],
  ['Liite sisältää maksajien nimiä', 'The attachment contains payers’ names'],
  ['Liitettä ei voitu tallentaa', 'The attachment could not be saved'],
  ['Kopiointi ei onnistunut', 'Copying failed'],
  // Settings (src/domain/settings.ts, transfer.ts, src/domain/bookkeeping/settings.ts, src/ui/settings-view.ts)
  ['Anna yhdistyksen nimi', 'Enter the name of the association'],
  ['Anna tilinumero IBAN-muodossa', 'Enter the account number as an IBAN'],
  ['Tilinumero ei ole kelvollinen IBAN', 'The account number is not a valid IBAN'],
  ['BIC on 8 tai 11 merkkiä', 'A BIC has 8 or 11 characters'],
  ['Anna myyntipaikalle nimi', 'Enter a name for the sales point'],
  ['Lyhytnumerossa on 5–6 numeroa', 'A short number has 5–6 digits'],
  ['Sama numero on jo listalla', 'The same number is already in the list'],
  ['Anna vähintään yksi maksajan nimi', 'Enter at least one payer name'],
  ['Anna tiliotteen selitys', 'Enter the explanation on the bank statement'],
  ['Lauseke ei ole kelvollinen', 'The expression is not valid'],
  ['Lausekkeesta puuttuu ryhmä', 'The expression has no '],
  ['Anna rivityypin nimi', 'Enter the name of the row type'],
  ['Sama nimi on jo toisella rivityypillä', 'Another row type already has this name'],
  ['Anna sarakkeen nimi', 'Enter the name of the column'],
  ['Tarkista punaisella merkityt kentät', 'Check the fields marked in red'],
  ['Tietoja ei voitu tallentaa tiedostoon', 'The data could not be saved to a file'],
  ['Tiedosto ei ole Kirstunvartijan asetustiedosto', 'The file is not a Kirstunvartija settings file'],
  ['Tiedosto on tallennettu uudemmalla versiolla', 'The file was saved with a newer version'],
  ['Asetukset tuotu – tarkista ja tallenna', 'Settings imported. Check and save them'],
  ['Tallenna tuodut tiedot ennen vientiä', 'Save the imported data before exporting'],
  ['lisätään, kun tallennat asetukset', 'are added when you save the settings'],
  ['Lisättiin ', 'Added '],
  ['oli jo olemassa', 'already here'],
  ['virheellistä riviä jätettiin pois', 'invalid rows were left out'],
  ['Oletukset palautettu', 'Defaults restored'],
  ['Oletuspohja palautettu', 'Default template restored'],
  // Start-up and saving (src/ui/start-view.ts, save-notice.ts, index.html)
  ['Tietokantaa ei voitu avata', 'The database could not be opened'],
  ['Sovellus on jo auki toisessa ikkunassa', 'The app is already open in another window'],
  ['Tiedot on tallennettu uudemmalla versiolla', 'The data was saved with a newer version'],
  ['Vanhoja tietoja ei voitu siirtää', 'The old data could not be moved'],
  ['Tietokantaa ei löydy', 'The database cannot be found'],
  ['Sovellusta ei voitu käynnistää', 'The app could not be started'],
  ['Aloitetaanko alusta', 'Start from scratch?'],
  ['Avaa käyttöohje selaimessa', 'Open the user guide in the browser'],
  ['Muutoksia ei voitu tallentaa', 'The changes could not be saved'],
  // The language switch (src/ui/language-switch.ts)
  ['Vaihdetaanko kieli?', 'Change the language?'],
  ['Lisätyt tiedostot unohdetaan.', 'The files you have added will be forgotten.'],
  ['Lomakkeen tallentamattomat tiedot katoavat.', 'Unsaved details in the form will be lost.'],
  ['Kieltä ei voi vaihtaa, ennen kuin muutokset on tallennettu', 'The language cannot be changed until the changes have been saved'],
  ['Kieltä ei voitu vaihtaa', 'The language could not be changed'],
  ['Esikatselu – tietoja ei tallenneta', 'Preview – nothing is saved'],
  // The move from an older version (src/domain/legacy/migrate.ts)
  ['Tiedot siirrettiin', 'Data moved'],
  ['vanhaa tietoa ei voitu siirtää', 'old items could not be moved'],
  ['Tarkista vakioviitteet', 'Check the standard references'],
  ['Vakioviite ei selviä tiedoista', 'cannot be read from the data'],
  ['Vanhoja asetuksia ei voitu lukea', 'The old settings could not be read'],
  // Maksulinkit (src/domain/amount.ts, reference.ts, payment.ts, template.ts, links.ts; src/app.ts, src/ui/summary.ts)
  ['Anna summa muodossa 15 tai 12,50', 'Enter the amount as 15 or 12,50'],
  ['Summan pitää olla yli 0 €', 'The amount must be over 0 €'],
  ['Vakioviite on numero', 'A standard reference is a number'],
  ['Viitenumerossa on 4–20 numeroa', 'A reference number has 4–20 digits'],
  ['Tarkistenumero ei täsmää', 'The check digit does not match'],
  ['MobilePay-numerossa on 5–6 numeroa', 'A MobilePay number has 5–6 digits'],
  ['Selain esti kopioinnin', 'The browser blocked copying'],
  ['Linkkiä ei voitu avata', 'The link could not be opened'],
  ['QR-koodia ei voitu tallentaa', 'The QR code could not be saved'],
  ['QR-koodia ei voitu luoda', 'The QR code could not be created'],
  ['Tuntematon kenttä', 'Unknown field'],
  ['Pohjassa ei ole maksulinkkiä', 'The template has no payment link'],
  ['Valitse maksun kohde.', 'Choose what the payment is for.'],
  ['Viitteellä on tapahtumia – valitse tapahtuma', 'The reference has events. Choose an event'],
  ['Linkkiä ei voi palauttaa', 'The link cannot be restored'],
  // Adding and changing an event (src/domain/catalogue.ts)
  ['Anna vakioviite.', 'Enter a standard reference.'],
  ['Anna vakioviitteelle nimi', 'Enter a name for the standard reference'],
  ['Vakioviite on jo luettelossa', 'The standard reference is already in the list'],
  ['Anna tapahtumalle nimi', 'Enter a name for the event'],
  ['Anna aloituspäivä', 'Enter a start date'],
  ['Tarkista eräpäivä', 'Check the due date'],
  ['ei voi olla eräpäivän jälkeen', 'cannot be after the due date'],
  ['Samalla vakioviitteellä on jo tapahtuma', 'The same standard reference already has an event'],
  ['Viitettä ei voi vaihtaa', 'The reference cannot be changed'],
  // Vakioviitteet (src/domain/catalogue.ts, src/ui/references/)
  ['Ei vakioviitteitä. Lisää kirjanpito-ohjelman antama vakioviite', 'No standard references. Add a standard reference given by your accounting software'],
  ['Kaikki vakioviitteet on arkistoitu', 'All standard references are archived'],
  ['Ei tapahtumia · ', 'No events · '],
  ['linkkiä ilman tapahtumaa', 'links without an event'],
  ['Numeroa ei voi muuttaa', 'The number cannot be changed'],
  ['Vakioviitettä ei voi poistaa', 'A standard reference that has events or links cannot be deleted'],
  ['Poistetaanko vakioviite', 'Delete the standard reference'],
  ['Samalla poistetaan', 'This also deletes'],
  ['perintätapausta', 'collection cases'],
  ['Tätä ei voi perua', 'This cannot be undone'],
  ['Arkistoitu: ', 'Archived: '],
  ['Palautettu: ', 'Restored: '],
  ['Poistettu: ', 'Deleted: '],
  // Maksuvalvonta: events (src/domain/taxman/events.ts, src/ui/taxman/view.ts)
  ['Ei eräpäivää', 'No due date'],
  ['Ei maksulinkkejä', 'No payment links'],
  ['Eräpäivä ei ole vielä mennyt', 'The due date has not passed yet'],
  ['Ei tarkistamattomia tapahtumia', 'No unchecked events'],
  ['Suljetaanko', 'without checking?'],
  ['Avataanko', 'Reopen '],
  ['Valitse ensin vähintään yksi tapahtuma', 'Choose at least one event first'],
  ['Tämän päivän maksut voivat puuttua', 'Today’s payments may still be missing'],
  // Maksuvalvonta: files (src/domain/taxman/payments.ts, registrations.ts, index.ts)
  ['jota Maksuvalvonta tarvitsee', 'which Payment tracking needs'],
  ['Tiedoston rivit kattavat vain ajan', 'The rows of the file only cover'],
  ['Ilmoittautumistiedostoa ei voitu lukea', 'The registration file could not be read'],
  ['Lisää tapahtuman ilmoittautumiset', 'Add the registrations of the event'],
  ['Lisää MobilePayn raportti tai OP:n tiliote', 'Add the MobilePay report or the OP bank statement'],
  ['Tilisiirtoja ei tarkistettu', 'Bank transfers were not checked'],
  ['MobilePay-maksuja ei tarkistettu', 'MobilePay payments were not checked'],
  ['riviä tuntematonta tyyppiä', 'rows of an unknown type'],
  ['kuuluu tapahtumiin tai vakioviitteisiin, joita ei valittu', 'that were not chosen'],
  ['joiden ilmoittautumiset puuttuvat tai ovat kesken', 'whose registrations are missing or not ready'],
  ['on jo käytetty tarkistetuissa tapahtumissa', 'already been used in checked events'],
  ['Tulokset näkyvät tässä', 'The results appear here'],
  // Maksuvalvonta: mapping (src/domain/taxman/mapping.ts, registrations.ts; src/ui/taxman/mapping.ts, src/app.ts)
  ['Lomake ei vaadi kirjautumista', 'The form does not require signing in'],
  ['Käytetään pohjaa', 'Using the template'],
  ['ei ole annettu summaa', 'has no amount'],
  ['ei ole yksikään tapahtuman linkkien hinnoista', 'is not one of the prices in the event’s links'],
  ['Ilmoittautuneella ei ole nimeä', 'A registrant has no name'],
  ['Sama sähköposti on ilmoittautunut', 'The same email address has registered'],
  ['Valitse sarakkeille roolit', 'Choose the roles of the columns'],
  ['Anna pohjalle nimi', 'Enter a name for the template'],
  ['Pohja tallennettu', 'Template saved'],
  ['Pohjaa ei voitu tallentaa', 'The template could not be saved'],
  ['(tyhjä)', '(blank)'],
  ['Tarkista hintaluokkien summat ja vahvista ne', 'Check the amounts of the price categories and confirm them'],
  ['ehdotus', 'suggestion'],
  ['Vahvista summat', 'Confirm amounts'],
  ['Summat vahvistettu', 'Amounts confirmed'],
  // Maksuvalvonta: results (src/domain/taxman/match.ts, own-event.ts; src/ui/taxman/results.ts)
  ['Kaksi yhtä hyvää vaihtoehtoa', 'Two equally good options'],
  ['Maksussa on tapahtuman', 'The payment has the reference of the event'],
  ['Samalla viitteellä on avoin tapahtuma', 'The same reference has an open event'],
  ['Viitteellä on myös linkkejä ilman tapahtumaa', 'The reference also has links without an event'],
  ['Maksu tuli tapahtuman', 'The payment came during the period of the event'],
  ['Maksu on jo liitetty tapahtumaan', 'The payment is already linked to the event'],
  ['Maksu tuli myyntipaikkaan, jota ei ole tapahtuman', 'The payment came to a sales point that is not in the links of the event'],
  ['Maksussa on useamman tapahtuman viite', 'The payment has the references of several events'],
  [' – puuttuu ', ' is missing.'],
  [' / odotettu ', 'Paid '],
  [', odotettu ', ', expected '],
  ['Maksettu kahdesti', 'Paid twice'],
  ['maksoiko useammasta lipusta', 'Was it for more than one ticket'],
  ['Selvitetyksi merkittyjä ilmoittautuneita', 'Registrants marked as resolved'],
  ['summa jäi mäppäämättä', 'in the column mapping'],
  ['Kirjanpidon viitejaossa', 'In “Sales by reference” in Bookkeeping'],
  ['Viitteettömät maksut, joille ei löytynyt ilmoittautunutta', 'Payments without a reference that match no registrant'],
  ['Hylätyt ehdotukset', 'Rejected suggestions'],
  ['Hylätty ehdotus', 'Rejected suggestion'],
  ['Ei kuulu tälle', 'Not for this person'],
  ['päällekkäistä riviä ohitettu', 'duplicate rows skipped'],
  ['Lisäksi usean tapahtuman viitteellä', 'Also with the references of several events'],
  ['Lisäksi selvitetyiksi merkittyjä maksuja', 'Also marked as resolved'],
  ['Sama maksu on päätetty useammassa tapahtumassa', 'The same payment has been decided in several events'],
  ['Poista ylimääräinen päätös', 'Delete extra decision'],
  ['Poistetaanko maksun päätös tapahtumista', 'Delete the decision about the payment in the following events'],
  ['ei ole valittu, joten et näe sen päätöstä nyt', 'is not chosen, so you cannot see its decision now'],
  // Maksuvalvonta: copying and decisions (src/ui/taxman/results.ts, view.ts)
  ['maksamattomalla ei ole sähköpostia', 'unpaid registrants have no email address'],
  ['vajaasti maksaneella ei ole sähköpostia', 'underpaid registrants have no email address'],
  ['Kopioidaanko silti', 'Copy anyway?'],
  ['Ei kopioitavaa', 'Nothing to copy'],
  ['Tapahtuman tallennetut päätökset', 'The event’s saved decisions'],
  ['Poistetaanko tapahtuman', 'Delete the saved decisions'],
  ['Sähköpostit kopioitu', 'Emails copied'],
  ['Lista kopioitu', 'List copied'],
  ['Viesti kopioitu', 'Message copied'],
  // Maksuvalvonta: moving to Perintä (src/domain/taxman/debts.ts, src/ui/taxman/results.ts, view.ts)
  ['Siirretäänkö silti perintään', 'Move to Collection anyway?'],
  ['MobilePaylla maksaneet ovat listalla', 'those who paid with MobilePay are on the list'],
  ['voi olla jo maksanut', 'may have paid already'],
  ['Siirretty perintään', 'Moved to Collection'],
  ['joten häntä ei siirretty', 'has no amount and was not moved'],
  ['joten heitä ei siirretty', 'have no amount and were not moved'],
  ['puuttuu nyt', 'now missing'],
  ['Perintätapaus on yhä auki', 'The collection case is still open'],
  ['Samalla sähköpostilla on avoin perintätapaus', 'The same email address has an open collection case'],
  ['Sama sähköposti on usealla', 'Several registrants have the same email address'],
  ['on yhä avoin perintätapaus', 'still has an open collection case'],
  ['maksaneella voi olla avoin perintätapaus', 'may have an open collection case'],
  ['ei löydy ilmoittautumisista', 'not found in the registrations'],
  ['ei ole perinnässä', 'not in Collection'],
  // Maksuvalvonta: settings (src/domain/taxman/settings.ts, src/ui/settings-view.ts)
  ['Tapahtumamyynnin myyntipaikkaa ei enää löydy', 'The sales point for event sales is no longer among the sales points'],
  ['niin Maksuvalvonta tietää, mistä tapahtumamaksut tulevat', 'so that Payment tracking knows where the event payments come from'],
  ['Ei tallennettuja pohjia', 'No saved templates'],
  // Perintä (src/domain/debts.ts, src/ui/debts/)
  ['Anna päivä.', 'Enter a date.'],
  ['Päivä ei voi olla tulevaisuudessa', 'The date cannot be in the future'],
  ['Anna summa, joka on yli 0 €', 'Enter an amount over 0 €'],
  ['Merkitäänkö maksetuksi', 'Mark as paid: '],
  ['Luovutaanko saatavasta', 'Waive: '],
  ['Merkitse myös selvitetyksi Maksuvalvonnassa', 'Also mark as resolved in Payment tracking'],
  ['Poistetaanko yhteydenotto', 'Delete the contact'],
  ['valitulla ei ole sähköpostia', 'selected people have no email address'],
  ['Merkitty maksetuksi. Tiedot poistettu', 'Marked as paid. Details deleted'],
  ['Saatavasta luovuttu', 'Waived. Details deleted'],
  ['Ei avoimia perintätapauksia', 'No open collection cases'],
  ['perintätapaus ei siirry tiedoston mukana', 'collection case is not included in the file'],
  ['perintätapausta ei siirry tiedoston mukana', 'collection cases are not included in the file'],
];

/** The Finnish fragments of `MESSAGES` that the guides explain with the tool, not in the chapter on the messages. */
const IN_THE_TOOL_CHAPTERS: readonly string[] = [
  'Ei kuulu tälle', // a button, in the table of the decisions
];

interface Guide {
  readonly language: Language;
  readonly text: string;
  /** The folder of its pictures, as the guide links to them. */
  readonly images: string;
  readonly firstSections: readonly [string, string];
  /** The chapter that explains the messages. */
  readonly messages: string;
  readonly privacy: string;
  /** What the privacy section says of the database and its copy. */
  readonly namesInDatabase: string;
  /** The section that the start-up error page opens. */
  readonly databaseHeading: string;
  /** The mark beside a suggested amount, as the guide quotes it. */
  readonly suggestionMark: string;
  /** The only section that may mention the old app name: how to update from it. */
  readonly updateHeading: string;
}

const GUIDES: readonly Guide[] = [
  {
    language: 'fi',
    text: guide,
    images: '../public/ohje/',
    firstSections: ['Miksi tämä sovellus on olemassa?', 'Käytä omalla harkinnalla'],
    messages: 'Viestit ja niiden korjaaminen',
    privacy: 'Tietosuoja',
    namesInDatabase: 'Tietokannassa ja sen kopiossa on nimiä',
    databaseHeading: '### Tietokanta on vioittunut tai kadonnut',
    suggestionMark: '”ehdotus”',
    updateHeading: '### Päivitys MobilePay Helperistä',
  },
  {
    language: 'en',
    text: englishGuide,
    images: '../public/ohje/en/',
    firstSections: ['Why does this app exist?', 'Use your own judgement'],
    messages: 'Messages and how to fix them',
    privacy: 'Privacy',
    namesInDatabase: 'The database and its copy contain names',
    databaseHeading: '### The database is damaged or missing',
    suggestionMark: '“suggestion”',
    updateHeading: '### Updating from MobilePay Helper',
  },
];

/** Text outside fenced code blocks. */
const prose = (md: string) => md.replace(/^```[\s\S]*?^```/gm, '');

const headings = (md: string) => [...prose(md).matchAll(/^#{1,6}[ \t]+(.+?)[ \t]*#*$/gm)].map((m) => m[1]!);

const headingLevels = (md: string) => [...prose(md).matchAll(/^(#{1,6})[ \t]/gm)].map((m) => m[1]!.length);

/** The ids that the headings get, both in the app and on GitHub. */
function headingIds(md: string): Set<string> {
  const seen = new Map<string, number>();
  return new Set(headings(md).map((h) => headingSlug(h, seen)));
}

const pictures = (md: string) => [...prose(md).matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)].map((m) => m[1]!);

/** The text of each `##` section, keyed by its title. */
function sections(md: string): { title: string; body: string }[] {
  const parts = prose(md).split(/^## /m).slice(1);
  return parts.map((p) => {
    const nl = p.indexOf('\n');
    return { title: p.slice(0, nl).trim(), body: p.slice(nl + 1) };
  });
}

/** Code names such as `taxman` and TaxmanRun stay; the Glossary explains them. */
const OLD_NAMES_IN_CODE = /MobilePay Helper|Link Generator|Bookkeeper['’]s Helper|The Taxman/;
const OLD_NAMES = /MobilePay Helper|Link Generator|Bookkeeper['’]s Helper|Taxman/;
const withoutUpgrade = ({ text: md, updateHeading }: Guide): string => {
  const at = md.indexOf(updateHeading);
  if (at < 0) return md;
  const next = md.slice(at + 4).search(/^#{2,3} /m);
  return md.slice(0, at) + (next < 0 ? '' : md.slice(at + 4 + next));
};

/** The text from a `###` heading to the next `##` or `###` heading; empty when there is no such heading. */
const sectionFrom = (md: string, heading: string): string => {
  const at = md.indexOf(`${heading}\n`);
  if (at < 0) return '';
  const next = md.slice(at + heading.length).search(/^#{2,3} /m);
  return next < 0 ? md.slice(at) : md.slice(at, at + heading.length + next);
};

/** The headings with neither text of their own nor subsections. A picture alone is not text. */
const emptySections = (md: string): string[] => {
  const parts = prose(md).split(/^(?=#{1,6}[ \t])/m).filter((p) => p.startsWith('#')).map((p) => {
    const [heading = '', ...body] = p.split('\n');
    return { heading, level: /^#+/.exec(heading)![0].length, body: body.join('\n').replace(/!\[[^\]]*\]\([^)]*\)/g, '').trim() };
  });
  return parts.filter((p, i) => p.body === '' && (parts[i + 1]?.level ?? 0) <= p.level).map((p) => p.heading);
};

describe('the messages', () => {
  it('every message fragment is a text of the app, and a pair is the same text in both languages', () => {
    const [finnish, english] = [renderAll(fi), renderAll(en)];
    const unknown = (texts: ReadonlyMap<string, string>, fragments: readonly string[]) =>
      fragments.filter((fragment) => fragment === '' || ![...texts.values()].some((text) => text.includes(fragment)));
    expect(unknown(finnish, MESSAGES.map(([f]) => f))).toEqual([]);
    expect(unknown(english, MESSAGES.map(([, e]) => e))).toEqual([]);
    const strangers = MESSAGES.filter(([f, e]) => ![...finnish].some(([path, text]) => text.includes(f) && english.get(path)?.includes(e)));
    expect(strangers).toEqual([]);
  });
});

describe('both guides', () => {
  it('have the same sections in the same order', () => {
    const [finnish, english] = GUIDES.map((g) => headingLevels(g.text));
    expect(english).toEqual(finnish);
  });

  it('have the same pictures in the same order, each in its own language', () => {
    const [finnish, english] = GUIDES.map((g) => pictures(g.text).map((src) => src.replace(g.images, '')));
    expect(english).toEqual(finnish);
    expect(finnish!.filter((name) => name.includes('/'))).toEqual([]);
  });

  it('link to each other at the top', () => {
    const top = (md: string) => md.slice(0, md.indexOf('\n## '));
    expect(top(guide)).toContain(`[In English](${REPO_URL}blob/main/docs/user-guide.md)`);
    expect(top(englishGuide)).toContain(`[Suomeksi](${REPO_URL}blob/main/docs/kayttoohje.md)`);
  });

  it.each([
    [guide, '### Englanninkieliset tiedostot'],
    [englishGuide, '### Files in English'],
  ])('give the names of an English report and the default ones they replace (%#)', (text, heading) => {
    const section = sectionFrom(text, heading);
    const rows = [...section.matchAll(/^\|(.+)\|$/gm)].map((m) => m[1]!.split('|').map((cell) => cell.trim()));
    const { customerNameColumn, paymentIdColumn } = defaultTaxman([]);
    const named = (o: object) => Object.values(o) as string[];
    const finnish = [...named(DEFAULT_BOOKKEEPING.types), ...named(DEFAULT_BOOKKEEPING.mpColumns), customerNameColumn, paymentIdColumn];
    const english = [...named(ENGLISH_BOOKKEEPING.types), ...named(ENGLISH_BOOKKEEPING.mpColumns), 'Customer name', 'PSP reference'];
    const wrong = finnish.filter((name, i) => !rows.some((r) => r[1] === `\`${name}\`` && r[2] === `\`${english[i]}\``));
    expect(wrong).toEqual([]);
  });

  it.each([
    [guide, '#### Tilitystä ei löydy raporteista', '#englanninkieliset-tiedostot'],
    [englishGuide, '#### A settlement is not in the reports', '#files-in-english'],
  ])('tell to check the row type of the settlement when a report in English has been read (%#)', (text, heading, link) => {
    // Only this message: `sectionFrom` goes on to the next chapter.
    const section = sectionFrom(text, heading).split(/^#### /m)[1] ?? '';
    expect(section).toContain(`\`${ENGLISH_BOOKKEEPING.types.payout}\``);
    expect(section).toContain(`(${link})`);
  });

  it('quote the message of an unknown file in English as the app shows it', () => {
    expect(sectionFrom(englishGuide, '#### Unknown file')).toContain(`“${en.bookkeeping.errors.unknownFile('`<columns>`')}”`);
  });
});

describe.each(GUIDES)('the user guide in $language', (g) => {
  afterEach(() => setLanguage('fi'));

  it('uses the present names of the app and its tools', () => {
    expect(withoutUpgrade(g).split('\n').filter((l) => OLD_NAMES.test(l))).toEqual([]);
  });

  it('has a section for every guide link in the app', () => {
    setLanguage(g.language);
    const targets = [...page.matchAll(/data-t-href="([^"]+)"/g)].map((m) => pageText(m[1]!).replace('#/ohje/', ''));
    const tools = (g.language === 'fi' ? fi : en).common.tools;
    expect(targets).toEqual([tools.links, tools.references, tools.bookkeeping, tools.taxman, tools.debts].map((name) => headingSlug(name)));
    const ids = headingIds(g.text);
    expect(targets.filter((id) => !ids.has(id))).toEqual([]);
  });

  it('opens with why the app exists and the use-at-your-own-judgement notice', () => {
    const [first, second] = sections(g.text);
    expect([first?.title, second?.title]).toEqual(g.firstSections);
    expect(second?.body).toMatch(/^>/m);
    expect(second?.body).toContain(`${REPO_URL}issues`);
    expect(second?.body).toContain(`${REPO_URL}blob/main/LICENSE`);
  });

  it('links only to web pages that the desktop app may open', () => {
    const permission = JSON.parse(capabilities).permissions.find((p: { identifier?: string }) => p.identifier === 'opener:allow-open-url');
    const allowed = (permission.allow as { url: string }[]).map((a) => a.url.replace(/\*$/, ''));
    const urls = [...prose(g.text).matchAll(/\]\((https?:[^)\s]+)\)/g)].map((m) => m[1]!);
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((url) => !allowed.some((a) => url.startsWith(a)))).toEqual([]);
    expect(allowed).toContain(REPO_URL);
  });

  it('has working internal links and images', () => {
    const ids = headingIds(g.text);
    const targets = [...prose(g.text).matchAll(/\]\(#([^)\s]+)\)/g)].map((m) => m[1]!);
    expect(targets.length).toBeGreaterThan(0);
    expect(targets.filter((id) => !ids.has(id))).toEqual([]);

    const srcs = pictures(g.text);
    expect(srcs.length).toBeGreaterThan(0);
    expect(srcs.filter((src) => !src.startsWith(g.images) || !images.has(src))).toEqual([]);
  });

  it('covers every user-facing message', () => {
    // Only the chapter on the messages counts: many of them are also mentioned in the chapters of the tools.
    const chapter = sections(g.text).find((s) => s.title === g.messages)!.body;
    const missing = MESSAGES.filter(([f]) => !IN_THE_TOOL_CHAPTERS.includes(f))
      .map(([f, e]) => (g.language === 'fi' ? f : e))
      .filter((m) => !chapter.includes(m));
    expect(missing).toEqual([]);
  });

  it('explains in the chapters of the tools the messages that are buttons there', () => {
    const buttons = MESSAGES.filter(([f]) => IN_THE_TOOL_CHAPTERS.includes(f)).map(([f, e]) => (g.language === 'fi' ? f : e));
    expect(buttons).toHaveLength(IN_THE_TOOL_CHAPTERS.length);
    expect(buttons.filter((m) => !g.text.includes(m))).toEqual([]);
  });

  it('explains the mark beside a suggested amount', () => {
    // The word alone is all over the guide, so its pair in MESSAGES would not notice a missing explanation.
    expect(g.text).toContain(g.suggestionMark);
  });

  it('has text in every section', () => {
    expect(emptySections(g.text)).toEqual([]);
  });

  it('tells where the database is on every system and that it can contain names', () => {
    const s = sections(g.text).find((x) => x.title === g.privacy)!.body;
    for (const p of [
      '%LOCALAPPDATA%\\io.github.jerealeksanteri.mobilepay-helper',
      '~/Library/Application Support/io.github.jerealeksanteri.mobilepay-helper',
      '~/.local/share/io.github.jerealeksanteri.mobilepay-helper',
      'kirstunvartija.db',
    ]) expect(s).toContain(p);
    expect(s).toContain(g.namesInDatabase);
    expect(g.text).not.toMatch(/[Ss]elainversio|browser version/);
  });

  it('is where the start-up error page opens it, at the section on a damaged or missing database', () => {
    setLanguage(g.language);
    const [address, id] = guideUrl().split('#');
    expect(address).toBe(`${REPO_URL}blob/main/docs/${g.language === 'fi' ? 'kayttoohje' : 'user-guide'}.md`);
    expect(headings(g.text).filter((h) => headingSlug(h) === id).map((h) => `### ${h}`)).toEqual([g.databaseHeading]);
  });
});

describe('docs/user-guide.md', () => {
  it('tells the Finnish name of each tool in the first paragraph of its chapter', () => {
    const keys = Object.keys(en.common.tools) as (keyof typeof en.common.tools)[];
    expect(keys).toHaveLength(5);
    const missing = keys.filter((key) => {
      const chapter = sections(englishGuide).find((s) => s.title === en.common.tools[key]);
      return !chapter?.body.trim().split('\n\n')[0]!.includes(fi.common.tools[key]);
    });
    expect(missing).toEqual([]);
  });
});

describe('docs/kayttoohje.md', () => {
  it('uses the Finnish names, as the app does', () => {
    expect(page.split('\n').filter((l) => OLD_NAMES.test(l))).toEqual([]);
  });

  it('uses the Finnish names in the app\'s own texts', () => {
    expect(Object.keys(appSources)).toContain('./main.ts');
    const old = Object.entries(appSources).flatMap(([name, code]) =>
      code.split('\n').filter((l) => OLD_NAMES_IN_CODE.test(l)).map((l) => `${name}: ${l.trim()}`));
    expect(old).toEqual([]);
  });
});

/**
 * The wiki source in docs/wiki/ is published to the GitHub wiki, where a page is addressed without `.md`. Links are
 * written so that they work in both places:
 * - another page: `Page-Name.md` or `Page-Name.md#heading-slug` (the publish step drops `.md`);
 * - the same page: `#heading-slug`;
 * - an image: `images/<name>.png` in docs/wiki/images/;
 * - source code: an absolute `https://github.com/jerealeksanteri/kirstunvartija/blob/main/<path>` (or `/tree/main/`
 *   for a folder), because relative paths into the repo do not work in the wiki.
 */
const WIKI_PAGES = [
  'Architecture', 'Build-and-Release', 'Byte-Exact-Outputs', 'Development', 'Download-Gate', 'File-Formats', 'Glossary',
  'Home', 'Payment-Tracking', 'Recognition-Rules', 'Settings', 'Settlements-and-Reconciliation', 'Testing', 'When-Formats-Change', '_Sidebar',
];
const WIKI_WARNING =
  'This wiki is generated from `docs/wiki/` in the repository. Edits made in the browser are overwritten on the next ' +
  'publish. Change the files in the repository instead.';
const REPO_URL = 'https://github.com/jerealeksanteri/kirstunvartija/';

const pageName = (key: string) => key.replace(/^.*\//, '').replace(/\.md$/, '');
const wikiPages = new Map(Object.entries(wiki).map(([key, text]) => [pageName(key), text]));

/** Same length as `md`, with fenced code blocks and inline code blanked out (newlines kept), so offsets still line up. */
const blankCode = (md: string) =>
  md
    .replace(/^```[\s\S]*?^```/gm, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/`[^`\n]*`/g, (m) => ' '.repeat(m.length));

interface Link { readonly text: string; readonly href: string; readonly textStart: number; readonly textEnd: number; readonly end: number; readonly index: number }

function links(md: string): Link[] {
  return [...blankCode(md).matchAll(/!?\[((?:[^[\]\n]|\[[^\]\n]*\])*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => {
    const textStart = m.index + m[0].indexOf('[') + 1;
    return { text: m[1]!, href: m[2]!, textStart, textEnd: textStart + m[1]!.length, end: m.index + m[0].length, index: m.index };
  });
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The terms whose first mention on the page is not a link to their Glossary entry. A mention is the term as a whole
 * word (case-insensitive; a hyphen counts as part of the word, so `tosite` is not found in `Tuonti-tosite`) outside
 * headings, code and link targets.
 */
function unlinkedTerms(md: string, terms: readonly string[]): string[] {
  const pageLinks = links(md);
  let text = blankCode(md).replace(/^#{1,6}[ \t].*$/gm, (m) => ' '.repeat(m.length));
  for (const l of pageLinks) text = text.slice(0, l.textEnd) + ' '.repeat(l.end - l.textEnd) + text.slice(l.end);
  return terms.filter((term) => {
    const found = new RegExp(`(?<![\\p{L}\\p{N}-])${escapeRegExp(term)}(?![\\p{L}\\p{N}-])`, 'iu').exec(text);
    if (!found) return false;
    const end = found.index + term.length;
    return !pageLinks.some((l) => l.href === `Glossary.md#${headingSlug(term)}` && l.textStart <= found.index && end <= l.textEnd);
  });
}

describe('docs/wiki', () => {
  it('has exactly the planned pages', () => {
    expect([...wikiPages.keys()].sort()).toEqual([...WIKI_PAGES].sort());
  });

  it('opens Home with the overwrite warning', () => {
    const firstLine = (wikiPages.get('Home') ?? '').trim().split('\n')[0]!;
    expect(firstLine).toContain(WIKI_WARNING);
  });

  it('has working page links, anchors and images', () => {
    const broken: string[] = [];
    for (const [name, md] of wikiPages) {
      for (const { href } of links(md)) {
        if (/^(https?:|mailto:)/.test(href)) continue;
        const where = `${name}: ${href}`;
        if (href.startsWith('images/')) {
          if (!wikiImages.has(`../docs/wiki/${href}`)) broken.push(where);
          continue;
        }
        // `Page.md`, `Page.md#anchor` or `#anchor` on the same page; anything else (e.g. `../src/x.ts`) is broken.
        const m = /^(?:([A-Za-z0-9_-]+)\.md)?(?:#(.+))?$/.exec(href);
        const target = m?.[1] ?? (m?.[2] ? name : undefined);
        const page = target === undefined ? undefined : wikiPages.get(target);
        if (page === undefined || (m?.[2] !== undefined && !headingIds(page).has(m[2]))) broken.push(where);
      }
    }
    expect(broken).toEqual([]);
  });

  it('links source code by absolute GitHub URL to files that exist', () => {
    // Vite leaves the importing file out of its own glob.
    const files = new Set([...repoFiles, '/src/docs.test.ts']);
    const broken: string[] = [];
    for (const [name, md] of wikiPages) {
      for (const { href } of links(md)) {
        if (!href.startsWith(REPO_URL)) continue;
        const m = /^(blob|tree)\/main\/([^#?]+)/.exec(href.slice(REPO_URL.length));
        if (!m) continue; // wiki, issues, releases, …
        const path = `/${m[2]!.replace(/\/$/, '')}`;
        const exists = m[1] === 'blob' ? files.has(path) : repoFiles.some((f) => f.startsWith(`${path}/`));
        if (!exists) broken.push(`${name}: ${href}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('lists every page in the sidebar', () => {
    const targets = new Set(links(wikiPages.get('_Sidebar') ?? '').map((l) => l.href.replace(/\.md(#.*)?$/, '')));
    expect(WIKI_PAGES.filter((p) => p !== '_Sidebar' && !targets.has(p))).toEqual([]);
  });

  it('uses the Finnish names', () => {
    const allowed = /MobilePay Helper 1\.2\.0/;
    const old = [...wikiPages].flatMap(([name, md]) =>
      md.split('\n').filter((l) => OLD_NAMES_IN_CODE.test(l) && !allowed.test(l)).map((l) => `${name}: ${l.slice(0, 80)}`));
    expect(old).toEqual([]);
  });

  it('finds unlinked Glossary terms', () => {
    const terms = ['tiliote', 'viite', 'tosite', 'Tuonti-tosite', 'OP'];
    expect(unlinkedTerms('A tiliote and `viite`. Tilitysviite, Tuonti-tosite.', terms)).toEqual(['tiliote', 'Tuonti-tosite']);
    expect(unlinkedTerms('[Tiliote](Glossary.md#tiliote), then tiliote; [x](OP.md) OP:n.', terms)).toEqual(['OP']);
    expect(unlinkedTerms('## Tiliote\n\n[OP](Glossary.md#op)\n\n```\ntosite\n```\n', terms)).toEqual([]);
  });

  it('links the first mention of every Glossary term on a page to the Glossary', () => {
    const terms = [...prose(wikiPages.get('Glossary') ?? '').matchAll(/^###[ \t]+(.+?)[ \t]*$/gm)].map((m) => m[1]!);
    expect(terms.length).toBeGreaterThan(10);
    const unlinked = [...wikiPages]
      .filter(([name]) => name !== 'Glossary' && name !== '_Sidebar')
      .flatMap(([name, md]) => unlinkedTerms(md, terms).map((term) => `${name}: ${term}`));
    expect(unlinked).toEqual([]);
  });
});

/**
 * The repo is public, so the docs may only hold invented data.
 *
 * - Sales point short numbers are 5–6 digits. Every run of exactly 5–6 digits that is not part of a longer number
 *   (pattern `SALES_POINT`) must be one of the invented numbers in `ALLOWED_SALES_POINTS`. Write amounts with a
 *   decimal comma and dates with dots so they never look like a sales point.
 * - Every IBAN-looking string (pattern `IBAN`: country code, two check digits and groups of up to four characters)
 *   must be the test IBAN `TEST_IBAN`, which the app also uses in its template preview.
 */
const SALES_POINT = /(?<![\d])\d{5,6}(?![\d])/g;
const ALLOWED_SALES_POINTS: ReadonlySet<string> = new Set(['12345', '23456', '34567']);
const IBAN = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?\b/g;
const TEST_IBAN = 'FI2112345600000785';

describe('no real-looking data in the docs', () => {
  const docs: Record<string, string> = { 'docs/kayttoohje.md': guide, 'docs/user-guide.md': englishGuide, ...wiki };

  it('uses patterns that catch what they should', () => {
    expect('myyntipaikka 54321, 1234, 1234567, 123456'.match(SALES_POINT)).toEqual(['54321', '123456']);
    expect('FI21 1234 5600 0007 85 ja DE89370400440532013000'.match(IBAN)?.map((s) => s.replace(/ /g, ''))).toEqual([
      TEST_IBAN,
      'DE89370400440532013000',
    ]);
  });

  it('contains no real-looking sales point numbers', () => {
    for (const [file, text] of Object.entries(docs)) {
      const found = (text.match(SALES_POINT) ?? []).filter((n) => !ALLOWED_SALES_POINTS.has(n));
      expect(found, file).toEqual([]);
    }
  });

  it('contains no IBAN other than the test IBAN', () => {
    for (const [file, text] of Object.entries(docs)) {
      const found = (text.match(IBAN) ?? []).map((s) => s.replace(/ /g, '')).filter((s) => s !== TEST_IBAN);
      expect(found, file).toEqual([]);
    }
  });
});

describe('the release notes', () => {
  const parts = sections(releaseNotes);
  const section = (title: string) => parts.find((s) => s.title === title)?.body ?? '';

  it('end with an English section that has the files to download, the first launch and the English guide', () => {
    const english = section('In English');
    expect(parts.at(-1)?.title).toBe('In English');
    const files = [...section('Lataus').matchAll(/`([^`]+)`/g)].map((m) => m[1]!);
    expect(files).toEqual(expect.arrayContaining(['.dmg', '-setup.exe', '.AppImage']));
    expect(files.filter((file) => !english.includes(`\`${file}\``))).toEqual([]);
    expect(english).toContain('Kirstunvartija.app');
    expect(english).toContain('Open Anyway');
    expect(english).toContain('Run anyway');
    expect(english).toContain(`${REPO_URL}blob/main/docs/user-guide.md`);
    expect(english).toContain(`${REPO_URL}blob/main/docs/user-guide.md#files-in-english`);
  });

  it('link only to sections that the English guide has', () => {
    const linked = [...releaseNotes.matchAll(/user-guide\.md#([^)\s]+)/g)].map((m) => m[1]!);
    expect(linked.filter((id) => !headingIds(englishGuide).has(id))).toEqual([]);
  });
});

describe('updating from MobilePay Helper', () => {
  const conf = JSON.parse(tauriConf);

  it('keeps the identifier, which names the folder of the stored data', () => {
    expect(conf.identifier).toBe('io.github.jerealeksanteri.mobilepay-helper');
    expect(conf.productName).toBe('Kirstunvartija');
    expect(conf.app.windows[0].title).toBe('Kirstunvartija');
  });

  it('replaces the old package where the installer can', () => {
    expect(conf.bundle.windows?.wix?.upgradeCode).toBe('d3e3c2c8-4b8a-55b2-a3c8-19f74ab4a872');
    const old = ['mobile-pay-helper'];
    expect(conf.bundle.linux?.deb).toMatchObject({ provides: old, conflicts: old, replaces: old });
    expect(conf.bundle.linux?.rpm).toMatchObject({ provides: old, conflicts: old, obsoletes: old });
  });

  /** The text from the update heading to the next heading. */
  const updateSection = (text: string, title: string): string => {
    const at = text.search(new RegExp(`^ *#{2,3} ${title}`, 'm'));
    const rest = at < 0 ? '' : text.slice(at).trimStart();
    const next = rest.slice(3).search(/^ *#{2,3} /m);
    return next < 0 ? rest : rest.slice(0, next + 3);
  };

  const FINNISH = {
    title: 'Päivitys MobilePay Helperistä',
    warning: 'älä valitse sovelluksen tietojen poistamista',
    removal: 'Poista vanha MobilePay Helper',
    // The uninstaller of 1.2.0 is in English.
    choice: '”Delete the application data”',
    notFullBackup: 'Tiedostossa ei ole tallennettuja linkkejä eikä päätöksiä',
  };
  const ENGLISH = {
    title: 'Updating from MobilePay Helper',
    warning: 'do not choose to delete the data of the app',
    removal: 'Remove the old MobilePay Helper',
    choice: '“Delete the application data”',
    notFullBackup: 'The file does not have the saved links or the decisions',
  };

  it.each([
    ['the Finnish guide', guide, FINNISH],
    ['the English guide', englishGuide, ENGLISH],
    ['the release notes', releaseNotes, FINNISH],
  ])('warns in %s about deleting the shared data before telling to remove the old app', (_, text, words) => {
    const section = updateSection(text, words.title);
    const warning = section.indexOf(words.warning);
    expect(warning).toBeGreaterThan(0);
    expect(section.indexOf(words.removal)).toBeGreaterThan(warning);
    expect(section).toContain(words.choice);
    // The exported file is not a full backup.
    expect(section).toContain(words.notFullBackup);
  });

  it('builds a manual test run into its own draft, never into a published release', () => {
    expect(releaseWorkflow).toContain("PREFIX: ${{ github.ref_type == 'tag' && 'v' || 'test-v' }}");
  });

  it('collects the files of all three builds in one draft and publishes that one', () => {
    /** The text of one job, from its key to the next job. */
    const job = (name: string) => new RegExp(`^  ${name}:\\n(?:(?:    .*)?\\n)*`, 'm').exec(releaseWorkflow)?.[0] ?? '';
    // Builds that finish at the same moment would each create a draft of their own.
    expect(job('draft')).toContain('scripts/draft-release.sh');
    expect(job('build')).toContain('needs: draft');
    expect(job('build')).toContain('releaseId: ${{ needs.draft.outputs.id }}');
    expect(job('build')).not.toMatch(/tagName|releaseDraft/);
    expect(job('publish')).toContain('needs: [draft, build]');
    expect(job('publish')).toContain('releases/${{ needs.draft.outputs.id }}');
  });
});

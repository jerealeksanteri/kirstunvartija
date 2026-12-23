/**
 * Keeps the user guide (docs/kayttoohje.md) and the wiki (docs/wiki/*.md) in step with the app: every user-facing
 * message is explained, internal links and images resolve, and no real-looking data slips into the public repo.
 */
import { describe, expect, it } from 'vitest';
import guide from '../docs/kayttoohje.md?raw';
import page from '../index.html?raw';
import releaseNotes from '../.github/release-notes.md?raw';
import releaseWorkflow from '../.github/workflows/release.yml?raw';
import capabilities from '../src-tauri/capabilities/default.json?raw';
import tauriConf from '../src-tauri/tauri.conf.json?raw';
import { guideUrl } from './config';
import { headingSlug } from './ui/help/render';
import { pageText } from './ui/page-texts';

const appSources = import.meta.glob<string>(['./**/*.ts', '!./**/*.test.ts', '!./domain/bookkeeping/**'], { query: '?raw', import: 'default', eager: true });
const wiki = import.meta.glob<string>('../docs/wiki/*.md', { query: '?raw', import: 'default', eager: true });
const images = new Set(Object.keys(import.meta.glob('../public/ohje/*.png')));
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
 * toasts). When you add a message to the app, explain it in the guide's "Viestit ja niiden korjaaminen" section and
 * add its fragment here. Fragments avoid the parts that vary (names, dates, amounts).
 */
const MESSAGES: readonly string[] = [
  // Kirjanpito: file list (src/domain/bookkeeping/index.ts, statement.ts, report.ts; src/ui/bookkeeping/view.ts)
  'Tuntematon tiedosto',
  'Tarkista sarakkeiden nimet asetuksista',
  'puuttuu sarake',
  'Tiliotteesta puuttuu sarake',
  'Raportista puuttuu sarake',
  'Raportista puuttuu Viesti-sarake',
  'ei voi lukea päivämääräksi',
  'ei voi lukea summaksi',
  'Vain yksi tiliote kerrallaan',
  'Korvataanko tiliote',
  'Tiedostoa ei voitu lukea',
  'Lisää OP:n tiliote',
  'Lisää MobilePayn raportit',
  // Saldo chain (src/domain/bookkeeping/settlements.ts)
  'Saldo ei täsmää',
  'tiedosto on muokattu tai rivejä puuttuu',
  'raporttien väliin jää aukko',
  'Rivien järjestystä ei voi päätellä',
  // Reconciliation and the download gate (src/domain/bookkeeping/reconcile.ts, index.ts)
  'alkaa kesken tilitysjakson',
  'jota ei löydy raporteista',
  'ei vastaa tiliotetta',
  'Selvitä ero ennen latausta',
  'ei vastaa tositerivien nettosummaa',
  'Puhdistettua tiliotetta ja tositerivejä ei voi ladata',
  'Saldo oli negatiivinen',
  'Tilityksessä on tuntematon rivityyppi',
  'Tuntematon rivityyppi',
  // Summary (src/ui/bookkeeping/view.ts)
  'Tiliote kattaa useamman kuukauden',
  'summa eroaa',
  'tarkistettava',
  'ilman raporttia',
  'odottaa laajempaa raporttia',
  'Vaatii toimenpiteen',
  'muilta kuukausilta',
  'päällekkäistä riviä',
  'muistuttaa MobilePay-tilitystä',
  'saldon täydennys',
  'Tarkista, että ne on kirjattu oikein',
  'Selvitä ne ennen kirjaamista',
  'ei ole vielä tilitetty',
  'Raportin rivejä ei voitu lukea',
  'Tiedostoa ei voitu tallentaa',
  // Reconciliation table and cards (src/ui/bookkeeping/results.ts, cards.ts; src/domain/bookkeeping/attachment.ts)
  'Ei raportissa',
  'Raportti alkaa kesken',
  'Tilittämättä',
  'Näyttää MobilePay-tilitykseltä',
  'katso syy yhteenvedosta',
  'Raportit ovat eri muodossa',
  'Liite sisältää maksajien nimiä',
  'Liitettä ei voitu tallentaa',
  'Kopiointi ei onnistunut',
  // Settings (src/domain/settings.ts, transfer.ts, src/domain/bookkeeping/settings.ts, src/ui/settings-view.ts)
  'Anna yhdistyksen nimi',
  'Anna tilinumero IBAN-muodossa',
  'Tilinumero ei ole kelvollinen IBAN',
  'BIC on 8 tai 11 merkkiä',
  'Anna myyntipaikalle nimi',
  'Lyhytnumerossa on 5–6 numeroa',
  'Sama numero on jo listalla',
  'Anna vähintään yksi maksajan nimi',
  'Anna tiliotteen selitys',
  'Lauseke ei ole kelvollinen',
  'Lausekkeesta puuttuu ryhmä',
  'Anna rivityypin nimi',
  'Sama nimi on jo toisella rivityypillä',
  'Anna sarakkeen nimi',
  'Tarkista punaisella merkityt kentät',
  'Tietoja ei voitu tallentaa tiedostoon',
  'Tiedosto ei ole Kirstunvartijan asetustiedosto',
  'Tiedosto on tallennettu uudemmalla versiolla',
  'Asetukset tuotu – tarkista ja tallenna',
  'Tallenna tuodut tiedot ennen vientiä',
  'lisätään, kun tallennat asetukset',
  'Lisättiin ',
  'oli jo olemassa',
  'virheellistä riviä jätettiin pois',
  'Oletukset palautettu',
  'Oletuspohja palautettu',
  // Start-up and saving (src/ui/start-view.ts, save-notice.ts, index.html)
  'Tietokantaa ei voitu avata',
  'Sovellus on jo auki toisessa ikkunassa',
  'Tiedot on tallennettu uudemmalla versiolla',
  'Vanhoja tietoja ei voitu siirtää',
  'Tietokantaa ei löydy',
  'Sovellusta ei voitu käynnistää',
  'Aloitetaanko alusta',
  'Avaa käyttöohje selaimessa',
  'Muutoksia ei voitu tallentaa',
  // The language switch (src/ui/language-switch.ts)
  'Vaihdetaanko kieli? Lisätyt tiedostot unohdetaan.',
  'Vaihdetaanko kieli? Lomakkeen tallentamattomat tiedot katoavat.',
  'Kieltä ei voi vaihtaa, ennen kuin muutokset on tallennettu',
  'Kieltä ei voitu vaihtaa',
  'Esikatselu – tietoja ei tallenneta',
  // The move from an older version (src/domain/legacy/migrate.ts)
  'Tiedot siirrettiin',
  'vanhaa tietoa ei voitu siirtää',
  'Tarkista vakioviitteet',
  'Vakioviite ei selviä tiedoista',
  'Vanhoja asetuksia ei voitu lukea',
  // Maksulinkit (src/domain/amount.ts, reference.ts, payment.ts, template.ts, links.ts; src/app.ts, src/ui/summary.ts)
  'Anna summa muodossa 15 tai 12,50',
  'Summan pitää olla yli 0 €',
  'Vakioviite on numero',
  'Viitenumerossa on 4–20 numeroa',
  'Tarkistenumero ei täsmää',
  'MobilePay-numerossa on 5–6 numeroa',
  'Selain esti kopioinnin',
  'Linkkiä ei voitu avata',
  'QR-koodia ei voitu tallentaa',
  'QR-koodia ei voitu luoda',
  'Tuntematon kenttä',
  'Pohjassa ei ole maksulinkkiä',
  'Valitse maksun kohde.',
  'Viitteellä on tapahtumia – valitse tapahtuma',
  'Linkkiä ei voi palauttaa',
  // Adding and changing an event (src/domain/catalogue.ts)
  'Anna vakioviite.',
  'Anna vakioviitteelle nimi',
  'Vakioviite on jo luettelossa',
  'Anna tapahtumalle nimi',
  'Anna aloituspäivä',
  'Tarkista eräpäivä',
  'ei voi olla eräpäivän jälkeen',
  'Samalla vakioviitteellä on jo tapahtuma',
  'Viitettä ei voi vaihtaa',
  // Vakioviitteet (src/domain/catalogue.ts, src/ui/references/)
  'Ei vakioviitteitä. Lisää kirjanpito-ohjelman antama vakioviite',
  'Kaikki vakioviitteet on arkistoitu',
  'Ei tapahtumia · ',
  'linkkiä ilman tapahtumaa',
  'Numeroa ei voi muuttaa',
  'Vakioviitettä ei voi poistaa',
  'Poistetaanko vakioviite',
  'Samalla poistetaan',
  'perintätapausta',
  'Tätä ei voi perua',
  'Arkistoitu: ',
  'Palautettu: ',
  'Poistettu: ',
  // Maksuvalvonta: events (src/domain/taxman/events.ts, src/ui/taxman/view.ts)
  'Ei eräpäivää',
  'Ei maksulinkkejä',
  'Eräpäivä ei ole vielä mennyt',
  'Ei tarkistamattomia tapahtumia',
  'Suljetaanko',
  'Avataanko',
  'Valitse ensin vähintään yksi tapahtuma',
  'Tämän päivän maksut voivat puuttua',
  // Maksuvalvonta: files (src/domain/taxman/payments.ts, registrations.ts, index.ts)
  'jota Maksuvalvonta tarvitsee',
  'Tiedoston rivit kattavat vain ajan',
  'Ilmoittautumistiedostoa ei voitu lukea',
  'Lisää tapahtuman ilmoittautumiset',
  'Lisää MobilePayn raportti tai OP:n tiliote',
  'Tilisiirtoja ei tarkistettu',
  'MobilePay-maksuja ei tarkistettu',
  'riviä tuntematonta tyyppiä',
  'kuuluu tapahtumiin tai vakioviitteisiin, joita ei valittu',
  'joiden ilmoittautumiset puuttuvat tai ovat kesken',
  'on jo käytetty tarkistetuissa tapahtumissa',
  'Tulokset näkyvät tässä',
  // Maksuvalvonta: mapping (src/domain/taxman/mapping.ts, registrations.ts; src/ui/taxman/mapping.ts, src/app.ts)
  'Lomake ei vaadi kirjautumista',
  'Käytetään pohjaa',
  'ei ole annettu summaa',
  'ei ole yksikään tapahtuman linkkien hinnoista',
  'Ilmoittautuneella ei ole nimeä',
  'Sama sähköposti on ilmoittautunut',
  'Valitse sarakkeille roolit',
  'Anna pohjalle nimi',
  'Pohja tallennettu',
  'Pohjaa ei voitu tallentaa',
  'Hintaluokalle "(tyhjä)"',
  'Tarkista hintaluokkien summat ja vahvista ne',
  '”ehdotus”',
  'Vahvista summat',
  'Summat vahvistettu',
  // Maksuvalvonta: results (src/domain/taxman/match.ts, own-event.ts; src/ui/taxman/results.ts)
  'Kaksi yhtä hyvää vaihtoehtoa',
  'Maksussa on tapahtuman',
  'Samalla viitteellä on avoin tapahtuma',
  'Viitteellä on myös linkkejä ilman tapahtumaa',
  'Maksu tuli tapahtuman',
  'Maksu on jo liitetty tapahtumaan',
  'Maksu tuli myyntipaikkaan, jota ei ole tapahtuman',
  'Maksussa on useamman tapahtuman viite',
  'puuttuu',
  '€ / odotettu',
  '€, odotettu',
  'Maksettu kahdesti',
  'maksoiko useammasta lipusta',
  'Selvitetyksi merkittyjä ilmoittautuneita',
  'summa jäi mäppäämättä',
  'Kirjanpidon viitejaossa',
  'Viitteettömät maksut, joille ei löytynyt ilmoittautunutta',
  'Hylätyt ehdotukset',
  'Hylätty ehdotus',
  'Ei kuulu tälle',
  'päällekkäistä riviä ohitettu',
  'Lisäksi usean tapahtuman viitteellä',
  'Lisäksi selvitetyiksi merkittyjä maksuja',
  'Sama maksu on päätetty useammassa tapahtumassa',
  'Poista ylimääräinen päätös',
  'Poistetaanko maksun päätös tapahtumista',
  'ei ole valittu, joten et näe sen päätöstä nyt',
  // Maksuvalvonta: copying and decisions (src/ui/taxman/results.ts, view.ts)
  'maksamattomalla ei ole sähköpostia',
  'vajaasti maksaneella ei ole sähköpostia',
  'Kopioidaanko silti',
  'Ei kopioitavaa',
  'Tapahtuman tallennetut päätökset',
  'Poistetaanko tapahtuman',
  'Sähköpostit kopioitu',
  'Lista kopioitu',
  'Viesti kopioitu',
  // Maksuvalvonta: moving to Perintä (src/domain/taxman/debts.ts, src/ui/taxman/results.ts, view.ts)
  'Siirretäänkö silti perintään',
  'MobilePaylla maksaneet ovat listalla',
  'voi olla jo maksanut',
  'Siirretty perintään',
  'joten häntä ei siirretty',
  'joten heitä ei siirretty',
  'puuttuu nyt',
  'Perintätapaus on yhä auki',
  'Samalla sähköpostilla on avoin perintätapaus',
  'Sama sähköposti on usealla',
  'on yhä avoin perintätapaus',
  'maksaneella voi olla avoin perintätapaus',
  'ei löydy ilmoittautumisista',
  'ei ole perinnässä',
  // Maksuvalvonta: settings (src/domain/taxman/settings.ts, src/ui/settings-view.ts)
  'Tapahtumamyynnin myyntipaikkaa ei enää löydy',
  'niin Maksuvalvonta tietää, mistä tapahtumamaksut tulevat',
  'Ei tallennettuja pohjia',
  // Perintä (src/domain/debts.ts, src/ui/debts/)
  'Anna päivä.',
  'Päivä ei voi olla tulevaisuudessa',
  'Anna summa, joka on yli 0 €',
  'Merkitäänkö maksetuksi',
  'Luovutaanko saatavasta',
  'Merkitse myös selvitetyksi Maksuvalvonnassa',
  'Poistetaanko yhteydenotto',
  'valitulla ei ole sähköpostia',
  'Merkitty maksetuksi. Tiedot poistettu',
  'Saatavasta luovuttu',
  'Ei avoimia perintätapauksia',
  'perintätapaus ei siirry tiedoston mukana',
  'perintätapausta ei siirry tiedoston mukana',
];

/** Text outside fenced code blocks. */
const prose = (md: string) => md.replace(/^```[\s\S]*?^```/gm, '');

const headings = (md: string) => [...prose(md).matchAll(/^#{1,6}[ \t]+(.+?)[ \t]*#*$/gm)].map((m) => m[1]!);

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
/** The only section that may mention the old app name: how to update from it. */
const UPGRADE_HEADING = '### Päivitys MobilePay Helperistä';
const withoutUpgrade = (md: string): string => {
  const at = md.indexOf(UPGRADE_HEADING);
  if (at < 0) return md;
  const next = md.slice(at + 4).search(/^#{2,3} /m);
  return md.slice(0, at) + (next < 0 ? '' : md.slice(at + 4 + next));
};

describe('docs/kayttoohje.md', () => {
  it('uses the Finnish names, as the app does', () => {
    expect(withoutUpgrade(guide).split('\n').filter((l) => OLD_NAMES.test(l))).toEqual([]);
    expect(page.split('\n').filter((l) => OLD_NAMES.test(l))).toEqual([]);
  });

  it('uses the Finnish names in the app\'s own texts', () => {
    expect(Object.keys(appSources)).toContain('./main.ts');
    const old = Object.entries(appSources).flatMap(([name, code]) =>
      code.split('\n').filter((l) => OLD_NAMES_IN_CODE.test(l)).map((l) => `${name}: ${l.trim()}`));
    expect(old).toEqual([]);
  });

  it('has a section for every Ohje link in the app', () => {
    const seen = new Map<string, number>();
    const ids = new Set(headings(guide).map((h) => headingSlug(h, seen)));
    const targets = [...page.matchAll(/data-t-href="([^"]+)"/g)].map((m) => pageText(m[1]!).replace('#/ohje/', ''));
    expect(targets).toEqual(['maksulinkit', 'vakioviitteet', 'kirjanpito', 'maksuvalvonta', 'perintä']);
    expect(targets.filter((id) => !ids.has(id))).toEqual([]);
  });

  it('covers every user-facing message', () => {
    const missing = MESSAGES.filter((m) => !guide.includes(m));
    expect(missing).toEqual([]);
  });

  it('opens with why the app exists and the use-at-your-own-judgement notice', () => {
    const [first, second] = sections(guide);
    expect(first?.title).toBe('Miksi tämä sovellus on olemassa?');
    expect(second?.title).toBe('Käytä omalla harkinnalla');
    expect(second?.body).toMatch(/^>/m);
    expect(second?.body).toContain('https://github.com/jerealeksanteri/kirstunvartija/issues');
    expect(second?.body).toContain('https://github.com/jerealeksanteri/kirstunvartija/blob/main/LICENSE');
  });

  it('tells where the database is on every system and that it can contain names', () => {
    const s = sections(guide).find((x) => x.title === 'Tietosuoja')!.body;
    for (const p of [
      '%LOCALAPPDATA%\\io.github.jerealeksanteri.mobilepay-helper',
      '~/Library/Application Support/io.github.jerealeksanteri.mobilepay-helper',
      '~/.local/share/io.github.jerealeksanteri.mobilepay-helper',
      'kirstunvartija.db',
    ]) expect(s).toContain(p);
    expect(s).toMatch(/Tietokannassa ja sen kopiossa on nimiä/);
    expect(guide).not.toMatch(/[Ss]elainversio/);
  });

  it('links only to web pages that the desktop app may open', () => {
    const permission = JSON.parse(capabilities).permissions.find((p: { identifier?: string }) => p.identifier === 'opener:allow-open-url');
    const allowed = (permission.allow as { url: string }[]).map((a) => a.url.replace(/\*$/, ''));
    const urls = [...prose(guide).matchAll(/\]\((https?:[^)\s]+)\)/g)].map((m) => m[1]!);
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((url) => !allowed.some((a) => url.startsWith(a)))).toEqual([]);
    expect(allowed).toContain(REPO_URL);
  });

  it('is where the start-up error page opens it, at the section on a damaged or missing database', () => {
    const [address, id] = guideUrl().split('#');
    expect(address).toBe(`${REPO_URL}blob/main/docs/kayttoohje.md`);
    expect(headings(guide).map((h) => headingSlug(h)).filter((slug) => slug === id)).toEqual(['tietokanta-on-vioittunut-tai-kadonnut']);
  });

  it('has working internal links and images', () => {
    const seen = new Map<string, number>();
    const ids = new Set(headings(guide).map((h) => headingSlug(h, seen)));
    expect(ids).toContain('maksulinkit');
    expect(ids).toContain('vakioviitteet');
    expect(ids).toContain('kirjanpito');
    expect(ids).toContain('maksuvalvonta');

    const links = [...prose(guide).matchAll(/\]\(#([^)\s]+)\)/g)].map((m) => m[1]!);
    expect(links.length).toBeGreaterThan(0);
    expect(links.filter((id) => !ids.has(id))).toEqual([]);

    const srcs = [...prose(guide).matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)].map((m) => m[1]!);
    expect(srcs.length).toBeGreaterThan(0);
    expect(srcs.filter((src) => !src.startsWith('../public/ohje/') || !images.has(src))).toEqual([]);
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

const slugsOf = (md: string) => {
  const seen = new Map<string, number>();
  return new Set(headings(md).map((h) => headingSlug(h, seen)));
};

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
        if (page === undefined || (m?.[2] !== undefined && !slugsOf(page).has(m[2]))) broken.push(where);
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
  const docs: Record<string, string> = { 'docs/kayttoohje.md': guide, ...wiki };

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
  const updateSection = (text: string): string => {
    const at = text.search(/^ *#{2,3} Päivitys MobilePay Helperistä/m);
    const rest = at < 0 ? '' : text.slice(at).trimStart();
    const next = rest.slice(3).search(/^ *#{2,3} /m);
    return next < 0 ? rest : rest.slice(0, next + 3);
  };

  it.each([['the guide', guide], ['the release notes', releaseNotes]])(
    'warns in %s about deleting the shared data before telling to remove the old app',
    (_, text) => {
      const section = updateSection(text);
      const warning = section.indexOf('älä valitse sovelluksen tietojen poistamista');
      const removal = section.indexOf('Poista vanha MobilePay Helper');
      expect(warning).toBeGreaterThan(0);
      expect(removal).toBeGreaterThan(warning);
      // The uninstaller of 1.2.0 is in English.
      expect(section).toContain('”Delete the application data”');
      // The exported file is not a full backup.
      expect(section).toContain('Tiedostossa ei ole tallennettuja linkkejä eikä päätöksiä');
    },
  );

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

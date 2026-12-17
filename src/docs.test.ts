/**
 * Keeps the user guide (docs/kayttoohje.md) and the wiki (docs/wiki/*.md) in step with the app: every user-facing
 * message is explained, internal links and images resolve, and no real-looking data slips into the public repo.
 */
import { describe, expect, it } from 'vitest';
import guide from '../docs/kayttoohje.md?raw';
import { headingSlug } from './ui/help/render';

const wiki = import.meta.glob<string>('../docs/wiki/*.md', { query: '?raw', import: 'default', eager: true });
const images = new Set(Object.keys(import.meta.glob('../public/ohje/*.png')));

/**
 * A stable fragment of every message the app shows to the user (blocks, warnings, notices, field errors and error
 * toasts). When you add a message to the app, explain it in the guide's "Viestit ja niiden korjaaminen" section and
 * add its fragment here. Fragments avoid the parts that vary (names, dates, amounts).
 */
const MESSAGES: readonly string[] = [
  // Bookkeeper's Helper: file list (src/domain/bookkeeping/index.ts, statement.ts, report.ts; src/ui/bookkeeping/view.ts)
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
  // Settings (src/domain/settings.ts, src/domain/bookkeeping/settings.ts, src/ui/settings-view.ts)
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
  'Asetuksia ei voitu tallentaa tiedostoon',
  'Tiedosto ei ole MobilePay Helperin asetustiedosto',
  'Asetukset tuotu – tarkista ja tallenna',
  'Oletukset palautettu',
  'Oletuspohja palautettu',
  // Link Generator (src/domain/amount.ts, reference.ts, payment.ts, template.ts; src/main.ts, src/ui/summary.ts)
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

describe('docs/kayttoohje.md', () => {
  it('covers every user-facing message', () => {
    const missing = MESSAGES.filter((m) => !guide.includes(m));
    expect(missing).toEqual([]);
  });

  it('opens with why the app exists and the use-at-your-own-judgement notice', () => {
    const [first, second] = sections(guide);
    expect(first?.title).toBe('Miksi tämä sovellus on olemassa?');
    expect(second?.title).toBe('Käytä omalla harkinnalla');
    expect(second?.body).toMatch(/^>/m);
    expect(second?.body).toContain('https://github.com/jerealeksanteri/mobilepay-helper/issues');
    expect(second?.body).toContain('https://github.com/jerealeksanteri/mobilepay-helper/blob/main/LICENSE');
  });

  it('has working internal links and images', () => {
    const seen = new Map<string, number>();
    const ids = new Set(headings(guide).map((h) => headingSlug(h, seen)));
    expect(ids).toContain('link-generator');
    expect(ids).toContain('bookkeepers-helper');

    const links = [...prose(guide).matchAll(/\]\(#([^)\s]+)\)/g)].map((m) => m[1]!);
    expect(links.length).toBeGreaterThan(0);
    expect(links.filter((id) => !ids.has(id))).toEqual([]);

    const srcs = [...prose(guide).matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)].map((m) => m[1]!);
    expect(srcs.length).toBeGreaterThan(0);
    expect(srcs.filter((src) => !src.startsWith('../public/ohje/') || !images.has(src))).toEqual([]);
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

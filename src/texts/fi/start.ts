/** Texts of the start: opening the database, the notice about the move from an older version, and the user guide's page. */
export const start = {
  /** The heading of the error page, by what went wrong. */
  titles: {
    failed: 'Tietokantaa ei voitu avata.',
    locked: 'Sovellus on jo auki toisessa ikkunassa.',
    newer: 'Tiedot on tallennettu uudemmalla versiolla. Päivitä sovellus.',
    migration: 'Vanhoja tietoja ei voitu siirtää. Ne ovat tallella. Yritä uudelleen.',
    missing: 'Tietokantaa ei löydy, vaikka se on ollut tällä koneella.',
  },
  backup: 'Jos sinulla on varmuuskopio, sulje sovellus, kopioi tiedosto alla näkyvään paikkaan ja avaa sovellus uudelleen.',
  file: (path: string) => `Tiedosto: ${path}`,
  /** The detail is technical and always in English. */
  reason: (detail: string) => `Syy: ${detail}`,
  restore: 'Palauta vanhat asetukset ja linkit',
  fresh: 'Aloita alusta',
  freshQuestion: 'Aloitetaanko alusta? Sovellus luo uuden tyhjän tietokannan.',
  crashTitle: 'Sovellusta ei voitu käynnistää.',
  crashText: 'Sulje sovellus ja avaa se uudelleen.',
  /** The guide's file in docs/, and its section on a damaged or missing database. */
  guideFile: 'kayttoohje.md',
  guideSection: 'tietokanta-on-vioittunut-tai-kadonnut',
  openGuide: 'Avaa käyttöohje selaimessa',
  guideAt: (url: string) => `Käyttöohje: ${url}`,
  guideTitle: 'Käyttöohje',
  version: (app: string, version: string) => `${app}, versio ${version}`,
  moved: {
    rows: (refs: number, events: number, links: number) =>
      `Tiedot siirrettiin: ${refs} vakioviitettä, ${events} tapahtumaa ja ${links} linkkiä. Tarkista ne Vakioviitteissä.`,
    skipped: (n: number) => `${n} vanhaa tietoa ei voitu siirtää.`,
    skippedRefs: (references: string) => `Tarkista vakioviitteet: ${references}.`,
    skippedUnnamed: (n: number) => `Vakioviite ei selviä tiedoista: ${n} kpl.`,
    settingsLost: 'Vanhoja asetuksia ei voitu lukea. Anna ne uudelleen.',
    ok: 'Selvä',
  },
};

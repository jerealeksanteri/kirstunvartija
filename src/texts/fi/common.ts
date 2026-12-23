/** Texts of the questions, notices and buttons that every area uses. */
export const common = {
  cancel: 'Peruuta',
  ok: 'OK',
  save: 'Tallenna',
  edit: 'Muokkaa',
  remove: 'Poista',
  copy: 'Kopioi',
  retry: 'Yritä uudelleen',
  undo: 'Kumoa',
  /** Between the last two things of a list. */
  and: 'ja',
  /** A text that somebody wrote, in quotation marks. */
  quoted: (text: string) => `”${text}”`,
  linkOpenFailed: 'Linkkiä ei voitu avata. Kopioi se ja avaa selaimessa.',
  copied: 'Kopioitu',
  copyFailed: 'Kopiointi ei onnistunut.',
  nothingToCopy: 'Ei kopioitavaa.',
  copyBlocked: 'Selain esti kopioinnin. Valitse teksti ja kopioi käsin.',
  closeNotice: 'Sulje ilmoitus',
  saveFailed: 'Muutoksia ei voitu tallentaa. Älä sulje sovellusta, ennen kuin tallennus onnistuu.',
  /** The names of the tools, by their code names. */
  tools: {
    links: 'Maksulinkit',
    references: 'Vakioviitteet',
    bookkeeping: 'Kirjanpito',
    taxman: 'Maksuvalvonta',
    debts: 'Perintä',
  },
};

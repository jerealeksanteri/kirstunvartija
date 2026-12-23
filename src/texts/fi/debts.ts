/** Texts of Perintä: the open cases, their contacts and closing them. */
export const debts = {
  errors: {
    nothing: 'Anna summa, joka on yli 0 €. Jos kaikki on maksettu, valitse Merkitse maksetuksi.',
    date: 'Anna päivä.',
    future: 'Päivä ei voi olla tulevaisuudessa.',
  },
  /** Saved as the note of the registrant in Maksuvalvonta, in the language of that moment. */
  resolvedNotes: {
    paid: 'Maksettu (Perintä)',
    waived: 'Luovuttu saatavasta',
  },
  /** The ways of contact, and the messages. */
  contactTypes: {
    reminder: 'Muistutus',
    collection: 'Perintä',
    other: 'Muu',
  },
  open: (n: number) => (n === 1 ? '1 avoin' : `${n} avointa`),
  notExported: (n: number) =>
    n === 1
      ? '1 avoin perintätapaus ei siirry tiedoston mukana. Selvitä se ennen kuin rahastonhoitaja vaihtuu.'
      : `${n} avointa perintätapausta ei siirry tiedoston mukana. Selvitä ne ennen kuin rahastonhoitaja vaihtuu.`,
  empty: 'Ei avoimia perintätapauksia. Siirrä maksamaton ilmoittautunut perintään Maksuvalvonnan tuloksista.',
  groups: {
    waiting: 'Odottaa maksua',
    none: 'Ei yhteyttä',
  },
  selectAll: 'Valitse kaikki',
  selectAllOf: (group: string) => `Valitse kaikki: ${group}`,
  selected: (n: number) => `Valitut (${n})`,
  /** Their names follow. */
  selectedWithoutEmail: (n: number) => `${n} valitulla ei ole sähköpostia:`,
  /** One case. The texts that take a name are labels for screen readers. */
  row: {
    event: (event: string, reference: string) => `${event} · viite ${reference}`,
    noEmail: 'Ei sähköpostia',
    others: (events: string) => `Toinen avoin tapaus: ${events}`,
    copyName: (name: string) => `Kopioi nimi: ${name}`,
    copyAmount: (amount: string) => `Kopioi summa: ${amount}`,
    copyReference: (reference: string) => `Kopioi viite: ${reference}`,
    messageOf: (name: string) => `Viesti: ${name}`,
    editOf: (name: string) => `Muokkaa: ${name}`,
  },
  form: {
    date: 'Päivä',
    type: 'Tapa',
    amount: 'Summa (€)',
    note: 'Huomautus',
  },
  contact: {
    record: 'Merkitse yhteydenotto…',
    recordOf: (name: string) => `Merkitse yhteydenotto: ${name}`,
    recordSelected: 'Merkitse yhteydenotto valituille',
    removeOf: (contact: string) => `Poista yhteydenotto: ${contact}`,
    removeQuestion: (contact: string) => `Poistetaanko yhteydenotto ${contact}?`,
  },
  close: {
    paid: 'Merkitse maksetuksi',
    paidOf: (name: string) => `Merkitse maksetuksi: ${name}`,
    paidQuestion: (name: string, event: string, amount: string) =>
      `Merkitäänkö maksetuksi: ${name}, ${event}, ${amount}? Tapauksen tiedot poistetaan, eikä niitä saa takaisin.`,
    paidDone: 'Merkitty maksetuksi. Tiedot poistettu.',
    waived: 'Luovu saatavasta',
    waivedOf: (name: string) => `Luovu saatavasta: ${name}`,
    waivedQuestion: (name: string, event: string, amount: string) =>
      `Luovutaanko saatavasta: ${name}, ${event}, ${amount}? Tapauksen tiedot poistetaan, eikä niitä saa takaisin.`,
    waivedDone: 'Saatavasta luovuttu. Tiedot poistettu.',
    resolve: 'Merkitse myös selvitetyksi Maksuvalvonnassa',
    resolveHint:
      'Henkilö ei silloin palaa maksamattomiin. Maksuvalvonta säilyttää hänen tunnisteensa, yleensä sähköpostin, joskus nimen, kunnes tapahtuma merkitään tarkistetuksi.',
  },
};

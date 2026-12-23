/** Texts of Maksuvalvonta: the events, the files, the column mapping and the results. */
export const taxman = {
  /** Why an event cannot be chosen. */
  blocked: {
    noDue: 'Ei eräpäivää – lisää eräpäivä Vakioviitteissä.',
    noLinks: 'Ei maksulinkkejä – tee tapahtumalle linkki, jotta hinta tiedetään.',
    notYet: 'Eräpäivä ei ole vielä mennyt.',
  },
  events: {
    unchecked: 'Tarkistamattomat',
    empty: 'Ei tarkistamattomia tapahtumia. Lisää tapahtuma Vakioviitteissä.',
    checked: (n: number) => `Tarkistetut (${n})`,
    close: 'Sulje tarkistamatta',
    closeOf: (event: string) => `Sulje tarkistamatta: ${event}`,
    closeQuestion: (event: string, decisions: number) =>
      `Suljetaanko ${event} tarkistamatta? Tapahtuma merkitään tarkistetuksi, ja sen tallennetut päätökset (${decisions} kpl) poistetaan.`,
    reopen: 'Avaa uudelleen',
    reopenOf: (event: string) => `Avaa uudelleen: ${event}`,
    reopenQuestion: (event: string, payments: number) =>
      `Avataanko ${event} uudelleen? ${payments === 1 ? '1 muualta liitetty maksu' : `${payments} muualta liitettyä maksua`} on taas muiden tapahtumien käytettävissä.`,
  },
  /** What to download for the chosen events. */
  download: {
    chooseEvent: 'Valitse ensin vähintään yksi tapahtuma.',
    title: (dates: string) => `Lataa tiedostot ajalta ${dates}`,
    statement: (dates: string) =>
      `OP: lataa tilin tapahtumat CSV-tiedostona ajalta ${dates}. Tiliote on valinnainen, mutta ilman sitä tilisiirtoja ei tarkisteta.`,
    report: (salesPoint: string) =>
      `MobilePay: lataa myyntipaikan ${salesPoint} raportti samalta ajalta ja valitse latauksessa Henkilökohtaiset tiedot.`,
    /** All sales points but the last, and the last. */
    reports: (salesPoints: string, last: string) =>
      `MobilePay: lataa myyntipaikkojen ${salesPoints} ja ${last} raportit samalta ajalta ja valitse latauksessa Henkilökohtaiset tiedot.`,
    today:
      'Tämän päivän maksut voivat puuttua vielä, ja tilisiirrot näkyvät OP:lla yleensä seuraavana pankkipäivänä. Jos odotat vielä maksuja, aja tarkistus uudelleen myöhemmin.',
  },
  /** Texts about a payment file besides those of Kirjanpito. */
  files: {
    missingColumn: (column: string) =>
      `Raportista puuttuu sarake ${column}, jota Maksuvalvonta tarvitsee. Lataa raportti uudelleen ja valitse latauksessa Henkilökohtaiset tiedot.`,
    coverage: (dates: string) => `Tiedoston rivit kattavat vain ajan ${dates} – tarkista, että latasit koko aikavälin.`,
  },
  /** The notices above the results. */
  notices: {
    noFile: 'Lisää MobilePayn raportti tai OP:n tiliote.',
    noStatement:
      'Tilisiirtoja ei tarkistettu, koska OP:n tiliotetta ei ole lisätty. Tilisiirrolla maksaneet näkyvät maksamattomina.',
    noReport: 'MobilePay-maksuja ei tarkistettu, koska MobilePayn raporttia ei ole lisätty.',
    unknownTypes: (n: number) => `Raportissa on ${n} riviä tuntematonta tyyppiä, joita ei tarkistettu.`,
    otherEvents: (n: number) => `${n} maksua kuuluu tapahtumiin tai vakioviitteisiin, joita ei valittu.`,
    notReady: (n: number) => `${n} maksua kuuluu valittuihin tapahtumiin, joiden ilmoittautumiset puuttuvat tai ovat kesken.`,
    used: (n: number, events: string) => `${n} maksua on jo käytetty tarkistetuissa tapahtumissa: ${events}.`,
  },
  registrations: {
    title: (event: string) => `${event}: Ilmoittautumiset`,
    drop: 'Pudota Formsin vienti (.xlsx tai .csv)',
    choose: 'Valitse tiedosto',
    change: 'Vaihda tiedosto',
    chooseFor: (event: string) => `Valitse ilmoittautumistiedosto: ${event}`,
    missing: 'Lisää tapahtuman ilmoittautumiset.',
    unreadable: 'Ilmoittautumistiedostoa ei voitu lukea. Tallenna se Excel-muodossa (.xlsx) tai CSV:nä.',
    notReady: 'Valitse sarakkeille roolit, niin maksut tarkistetaan.',
    notConfirmed: 'Tarkista hintaluokkien summat ja vahvista ne, niin maksut tarkistetaan.',
    noName: (row: number) => `Ilmoittautuneella ei ole nimeä. (rivi ${row})`,
    sameEmail: (email: string) => `Sama sähköposti on ilmoittautunut useammin kuin kerran. (${email})`,
    noAmount: (answer: string) => `Hintaluokalle "${answer}" ei ole annettu summaa.`,
    otherAmount: (sum: string) => `Odotettu summa ${sum} ei ole yksikään tapahtuman linkkien hinnoista.`,
  },
  mapping: {
    anonymous: 'Lomake ei vaadi kirjautumista – nimet otetaan lomakkeen kentistä, eikä sähköpostia ole kaikilla.',
    usesTemplate: (name: string) => `Käytetään pohjaa "${name}".`,
    title: (event: string, responses: number) => `${event}: ilmoittautumiset (${responses} vastausta)`,
    roles: {
      ignore: 'Ohita',
      email: 'Sähköposti',
      name1: 'Nimi, lähde 1',
      name2: 'Nimi, lähde 2',
      name3: 'Nimi, lähde 3',
      price: 'Hintaluokka',
      payerName: 'Maksajan nimi',
      id: 'Tunnus',
    },
    column: 'Sarake',
    examples: 'Esimerkit',
    role: 'Rooli',
    roleOf: (column: string) => `Rooli: ${column}`,
    /** After the name of a column that has the respondent's own account. */
    login: '(kirjautuminen)',
    priceTitle: (column: string) => `Hintaluokka: ${column}`,
    answer: 'Arvo',
    /** An answer that has been left empty. */
    blank: '(tyhjä)',
    amount: 'Summa',
    amountOf: (column: string, answer: string) => `Summa: ${column}, ${answer}`,
    suggestedAmountOf: (column: string, answer: string) => `Summa: ${column}, ${answer} (ehdotus)`,
    suggestion: 'ehdotus',
    confirm: 'Vahvista summat',
    confirmed: 'Summat vahvistettu.',
    preview: (n: number) => `Esikatselu (${n} ilmoittautunutta)`,
    expected: 'Odotettu summa',
    more: (n: number) => `… ja ${n} muuta`,
    saveTemplate: 'Tallenna pohjaksi',
    templateName: 'Pohjan nimi',
    noTemplateName: 'Anna pohjalle nimi.',
  },
  /** Why a payment is only suggested, or what else the treasurer has to know of it. */
  reasons: {
    tie: 'Kaksi yhtä hyvää vaihtoehtoa.',
    linked: (event: string) => `Maksu on jo liitetty tapahtumaan ${event}.`,
    during: (event: string) => `Maksu tuli tapahtuman ${event} aikana.`,
    otherReference: (event: string) => `Maksussa on tapahtuman ${event} viite.`,
    otherSalesPoint: (event: string) => `Maksu tuli myyntipaikkaan, jota ei ole tapahtuman ${event} linkeissä.`,
    openEvent: (event: string) => `Samalla viitteellä on avoin tapahtuma ${event} – tarkista, kumpaan maksu kuuluu.`,
    directLinks: 'Viitteellä on myös linkkejä ilman tapahtumaa – tarkista, mistä maksu on.',
    severalReferences: 'Maksussa on useamman tapahtuman viite.',
  },
  /** What is wrong with the amount that a registrant has paid. */
  amounts: {
    short: (paid: string, expected: string, missing: string) => `Maksettu ${paid} / odotettu ${expected} – puuttuu ${missing}.`,
    double: 'Maksettu kahdesti – palauta ylimääräinen maksu.',
    multiple: (paid: string) => `Maksu on ${paid} – maksoiko useammasta lipusta?`,
    over: (paid: string, expected: string) => `Maksettu ${paid}, odotettu ${expected}.`,
  },
  statuses: {
    paid: 'Maksettu',
    short: 'Vajaa',
    double: 'Tuplamaksu',
    multiple: 'Useampi lippu?',
    over: 'Liian suuri',
    unchecked: 'Summa tarkistamatta',
    resolved: 'Selvitetty',
    unpaid: 'Maksamatta',
  },
  /** How well the payer matches the registrant. */
  tiers: {
    certain: 'Varma',
    likely: 'Todennäköinen',
    weak: 'Heikko',
    none: 'Ei osumaa',
  },
  /** The channel that is not MobilePay. */
  transfer: 'Tilisiirto',
  /** Headings of the tables, also in the list for the clipboard. */
  columns: {
    name: 'Nimi',
    amount: 'Summa',
    date: 'Päivä',
    channel: 'Kanava',
    message: 'Viesti',
    actions: 'Toiminnot',
    tier: 'Taso',
    payer: 'Maksaja',
    suggestion: 'Ehdotus',
    reason: 'Syy',
    email: 'Sähköposti',
    expected: 'Odotettu',
    status: 'Tila',
    payments: 'Maksut',
    info: 'Tieto',
    note: 'Huomautus',
  },
  /** Headings of the lists on an event's card. */
  lists: {
    suggestions: 'Kuitattavat ehdotukset',
    weak: 'Heikot ehdotukset',
    rejected: 'Hylätyt ehdotukset',
    unpaid: 'Maksamatta',
    unregistered: 'Maksaneet ilman ilmoittautumista',
    deviations: 'Summapoikkeamat',
    resolved: 'Selvitetyt',
    paid: 'Maksettu',
  },
  /** The payments without a reference, under the cards. */
  unmatched: {
    title: 'Viitteettömät maksut, joille ei löytynyt ilmoittautunutta',
    table: 'Viitteettömät maksut',
  },
  /** What the treasurer decides by hand. The ones that take a name are labels for screen readers. */
  decisions: {
    accept: 'Hyväksy',
    acceptOne: (name: string) => `Hyväksy: ${name}`,
    acceptOf: (name: string, payer: string) => `Hyväksy: ${name}, maksaja ${payer}`,
    reject: 'Hylkää',
    rejectOf: (payer: string) => `Hylkää ehdotus, maksaja ${payer}`,
    rejected: 'Hylätty ehdotus',
    undoRejectOf: (payer: string) => `Kumoa hylkäys: ${payer}`,
    link: 'Liitä',
    linkTo: 'Liitä ilmoittautuneeseen…',
    registrant: 'Ilmoittautunut',
    chooseRegistrant: 'Valitse ilmoittautunut',
    undoLinkOf: (name: string, amount: string) => `Kumoa kohdistus: ${name}, ${amount}`,
    notTheirs: 'Ei kuulu tälle',
    notTheirsOf: (name: string, amount: string) => `Ei kuulu tälle: ${name}, ${amount}`,
    resolve: 'Merkitse selvitetyksi…',
    undoResolveOf: (name: string) => `Kumoa selvitys: ${name}`,
    note: 'Huomautus',
    noteOf: (name: string) => `Huomautus: ${name}`,
    /** How a payment came to the registrant. */
    automatic: 'automaattinen',
    byDecision: 'päätöksellä',
    /** A resolved registrant or payment in the list of the resolved ones. */
    resolvedRegistrant: 'Ilmoittautunut',
    resolvedPayment: (amount: string) => `Maksu ${amount}`,
    clear: 'Poista tallennetut päätökset',
    clearOf: (event: string) => `Poista tallennetut päätökset: ${event}`,
    clearQuestion: (event: string, n: number) => `Poistetaanko tapahtuman ${event} tallennetut päätökset (${n} kpl)?`,
  },
  /** A payment that has been decided in several events. */
  conflict: {
    title: (events: string, counted: string) =>
      `Sama maksu on päätetty useammassa tapahtumassa (${events}). Se lasketaan tapahtumaan ${counted}. Poista ylimääräinen päätös.`,
    remove: 'Poista ylimääräinen päätös',
    removeOf: (payer: string) => `Poista ylimääräinen päätös: ${payer}`,
    question: (events: string, counted: string) =>
      `Poistetaanko maksun päätös tapahtumista ${events}? Maksu lasketaan sen jälkeen vain tapahtumaan ${counted}.`,
    notChosen: (event: string) => `Tapahtumaa ${event} ei ole valittu, joten et näe sen päätöstä nyt.`,
  },
  /** Copying the messages and the lists of e-mails. */
  messages: {
    copy: 'Kopioi viesti',
    copyOf: (name: string) => `Kopioi viesti: ${name}`,
    copied: 'Viesti kopioitu',
    copyReminder: 'Kopioi muistutusviesti',
    copyCollection: 'Kopioi perintäviesti',
    /** Which message the buttons of the rows copy. */
    inRows: 'Rivien viesti',
    copyEmails: 'Kopioi sähköpostit (BCC)',
    copyShortEmails: 'Kopioi vajaasti maksaneiden sähköpostit (BCC)',
    emailsCopied: 'Sähköpostit kopioitu',
    copyAnyway: 'OP:n tiliotetta ei ole lisätty, joten tilisiirrolla maksaneet ovat listalla. Kopioidaanko silti?',
    /** Their names follow. */
    unpaidWithoutEmail: (n: number) => `${n} maksamattomalla ei ole sähköpostia:`,
    shortWithoutEmail: (n: number) => `${n} vajaasti maksaneella ei ole sähköpostia:`,
    copyList: 'Kopioi lista',
    listCopied: 'Lista kopioitu',
  },
  summary: {
    waiting: 'Tulokset näkyvät tässä, kun maksutiedostot ja ilmoittautumiset on lisätty.',
    /** "Odotettu … (3 ilmoittautunutta)   Saatu …": the sums are between the texts. */
    expected: 'Odotettu',
    registrants: (n: number) => `(${n} ilmoittautunutta)`,
    received: 'Saatu',
    /** The sum follows each of these. */
    withReference: (n: number) => `MobilePay viitteellä ${n} kpl`,
    withoutReference: (n: number) => `MobilePay ilman viitettä ${n} kpl`,
    transfers: (n: number) => `Tilisiirto ${n} kpl`,
    severalReferences: (n: number) => `Lisäksi usean tapahtuman viitteellä: ${n} kpl,`,
    resolvedPayments: (n: number) => `Lisäksi selvitetyiksi merkittyjä maksuja: ${n} kpl,`,
    /** The same sums in the label of their copy button. */
    figures: {
      expected: 'odotettu',
      received: 'saatu',
      withReference: 'mobilepay viitteellä',
      withoutReference: 'mobilepay ilman viitettä',
      transfers: 'tilisiirto',
      severalReferences: 'usean tapahtuman viitteellä',
      resolvedPayments: 'selvitetyiksi merkityt maksut',
    },
    resolvedRegistrants: (n: number) => `Selvitetyksi merkittyjä ilmoittautuneita ${n} (ei mukana odotetussa summassa).`,
    unmapped: (n: number) => `${n} ilmoittautuneen summa jäi mäppäämättä, joten sitä ei tarkistettu.`,
    paid: (n: number) => `${n} maksettu`,
    suggestions: (n: number) => `${n} kuitattavaa`,
    unpaid: (n: number) => `${n} maksamatta`,
    unregistered: (n: number) => `${n} ilman ilmoittautumista`,
    deviations: (n: number) => `${n} summapoikkeamaa`,
    bookkeeping:
      'Kirjanpidon viitejaossa MobilePay-maksut, joiden viestissä on muutakin kuin viite, ovat ilman viitettä -rivillä.',
    markChecked: 'Merkitse tarkistetuksi',
    markCheckedOf: (event: string) => `Merkitse tarkistetuksi: ${event}`,
    markCheckedQuestion: (event: string, decisions: number) =>
      `Merkitäänkö ${event} tarkistetuksi? Tapahtuman tallennetut päätökset (${decisions} kpl) poistetaan.`,
  },
  /** The registrants' cases in Perintä. */
  debts: {
    stillOpen: 'Perintätapaus on yhä auki.',
    differs: (amount: string, missing: string) => `Perinnässä ${amount} · puuttuu nyt ${missing}`,
    contacted: (amount: string, date: string) => `Perinnässä · ${amount} · viimeksi ${date}`,
    notContacted: (amount: string) => `Perinnässä · ${amount} · ei yhteyttä`,
    ambiguous: 'Samalla sähköpostilla on avoin perintätapaus – tarkista Perinnästä.',
    sharedEmail: 'Sama sähköposti on usealla – tarkista, että merkintä kuuluu hänelle.',
    open: 'Avaa Perinnässä',
    openOf: (name: string) => `Avaa Perinnässä: ${name}`,
    updateAmount: 'Päivitä perinnän summa',
    updateAmountOf: (name: string) => `Päivitä perinnän summa: ${name}`,
    move: 'Siirrä perintään',
    moveOf: (name: string) => `Siirrä perintään: ${name}`,
    moveAll: 'Siirrä kaikki perintään',
    moveShort: 'Siirrä vajaasti maksaneet perintään',
    moved: (n: number) => `Siirretty perintään: ${n}.`,
    noAmount: (n: number) => `${n} ilmoittautuneen summa puuttuu, joten ${n === 1 ? 'häntä' : 'heitä'} ei siirretty.`,
    paidWithCase: (n: number) => `${n} maksaneella on yhä avoin perintätapaus.`,
    paidUnclear: (n: number) => `${n} maksaneella voi olla avoin perintätapaus. Tarkista Perinnästä.`,
    casesWithoutRegistrant: (n: number) =>
      `${n === 1 ? '1 perintätapaus' : `${n} perintätapausta`} ei löydy ilmoittautumisista. Tarkista ${n === 1 ? 'se' : 'ne'} Perinnästä.`,
    /** The end of the questions that mark an event checked. */
    leftOut: (n: number) =>
      n === 1
        ? '1 maksamaton tai vajaasti maksanut ei ole perinnässä. Hänen tietonsa eivät säily.'
        : `${n} maksamatonta tai vajaasti maksanutta ei ole perinnässä. Heidän tietonsa eivät säily.`,
    /** Why someone who would be moved may have paid already, and the question after the reasons. */
    noStatement: 'OP:n tiliotetta ei ole lisätty, joten tilisiirrolla maksaneet ovat listalla.',
    noReport: 'MobilePayn raporttia ei ole lisätty, joten MobilePaylla maksaneet ovat listalla.',
    openSuggestions: (n: number) =>
      `Tapahtumassa on ${n === 1 ? '1 kuitattava ehdotus' : `${n} kuitattavaa ehdotusta`}, joten joku listalla voi olla jo maksanut.`,
    moveAnyway: 'Siirretäänkö silti perintään?',
  },
};

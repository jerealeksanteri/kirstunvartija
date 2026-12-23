/** Texts of Kirjanpito: its files, the reconciliation, the voucher lines and the download gate. */
export const bookkeeping = {
  kinds: {
    statement: 'OP:n tiliote',
    report: 'MobilePay-raportti',
    unknown: 'Tuntematon',
  },
  files: {
    read: 'Luettu',
    notUsed: 'Ei käytössä',
    checkColumns: 'Tarkista sarakkeiden nimet asetuksista.',
    /** Under a report that was read. */
    noSettlements: (types: string) =>
      `Raportista ei löytynyt tilityksiä. Asetuksista puuttuu rivityyppi: ${types}. Jos raportti on englanniksi tai MobilePay on nimennyt rivityypin uudelleen, kirjoita nimet kohtaan Asetukset → Kirjanpito → Rivityypit.`,
    checkTypes: 'Tarkista rivityypit asetuksista.',
    rows: (n: number) => (n === 1 ? '1 rivi' : `${n} riviä`),
    salesPoints: (names: string) => `Myyntipaikat: ${names}`,
    remove: 'Poista',
    removeFile: (file: string) => `Poista ${file}`,
    readFailed: (file: string) => `Tiedostoa ${file} ei voitu lukea.`,
    replaceStatement: (old: string, next: string) => `Korvataanko tiliote ${old} tiedostolla ${next}?`,
    addStatement: 'Lisää OP:n tiliote.',
    addReports: 'Lisää MobilePayn raportit.',
    csv: 'CSV-tiedosto',
  },
  /** Why a file, or the rows of a sales point in the reports, cannot be used. */
  errors: {
    unreadable: 'Tiedostoa ei voitu lukea CSV-tiedostona.',
    secondStatement: 'Vain yksi tiliote kerrallaan – poista toinen.',
    unknownFile: (columns: string) =>
      `Tuntematon tiedosto. Odotettiin OP:n tiliotetta tai MobilePayn raporttia. Puuttuvat sarakkeet: ${columns}.`,
    statementColumns: (columns: string) => `Tiliotteesta puuttuu sarake: ${columns}.`,
    statementDate: (column: string, value: string, line: number) =>
      `Tiliotteen sarakkeen "${column}" arvoa "${value}" ei voi lukea päivämääräksi (rivi ${line}).`,
    statementAmount: (column: string, value: string, line: number) =>
      `Tiliotteen sarakkeen "${column}" arvoa "${value}" ei voi lukea summaksi (rivi ${line}).`,
    reportColumns: (columns: string) => `Raportista puuttuu sarake: ${columns}.`,
    reportMessage: (column: string) =>
      `Raportista puuttuu ${column}-sarake, joten maksuja ei voi jakaa vakioviitteille. Lataa raportti uudelleen MobilePayn portaalista ja valitse latauksessa Henkilökohtaiset tiedot.`,
    reportDate: (column: string, value: string, line: number) =>
      `Raportin sarakkeen "${column}" arvoa "${value}" ei voi lukea päivämääräksi (rivi ${line}).`,
    reportAmount: (column: string, value: string, line: number) =>
      `Raportin sarakkeen "${column}" arvoa "${value}" ei voi lukea summaksi (rivi ${line}).`,
    balanceInFile: (line: number, file: string) =>
      `Saldo ei täsmää rivillä ${line} (tiedosto ${file}) – tiedosto on muokattu tai rivejä puuttuu.`,
    balanceBetweenFiles: (first: string, second: string) =>
      `Saldo ei täsmää tiedostojen ${first} ja ${second} välillä – raporttien väliin jää aukko.`,
    rowOrder: (file: string) => `Rivien järjestystä ei voi päätellä (tiedosto ${file}) – lataa raportti uudelleen.`,
    attachmentFormat: 'Raportit ovat eri muodossa. Lataa myyntipaikan raportti yhtenä tiedostona, niin liite voidaan muodostaa.',
  },
  /** What a settlement on the statement has to do with the reports; some of these close the download gate. */
  matches: {
    missing: (salesPoint: string, date: string) =>
      `Tiliotteella on myyntipaikan ${salesPoint} tilitys ${date}, jota ei löydy raporteista. Lataa myyntipaikan ${salesPoint} raportti, joka kattaa tämän päivän.`,
    incomplete: (salesPoint: string, date: string) =>
      `Myyntipaikan ${salesPoint} raportti alkaa kesken tilitysjakson, joten tilitykseltä ${date} puuttuu rivejä. Puhdistettua tiliotetta ja tositerivejä ei voi ladata, ennen kuin lataat raportin, joka alkaa aikaisemmasta päivästä.`,
    sumDiffers: (salesPoint: string, date: string, report: string, statement: string) =>
      `Myyntipaikan ${salesPoint} tilityksen ${date} summa raportissa (${report}) ei vastaa tiliotetta (${statement}). Selvitä ero ennen latausta.`,
    topUp: (sum: string) =>
      `Saldo oli negatiivinen, ja MobilePay laskuttaa ${sum} erikseen. Kirjaa lasku sen maksun yhteydessä.`,
    unknownType: (type: string, n: number, sum: string) => `Tilityksessä on tuntematon rivityyppi ${type} (${n} kpl, ${sum}).`,
    totalsDiffer: (removed: string, voucher: string) =>
      `Tiliotteelta poistettavien MobilePay-rivien summa (${removed}) ei vastaa tositerivien nettosummaa (${voucher}). Puhdistettua tiliotetta ja tositerivejä ei voi ladata.`,
  },
  /** Descriptions of the voucher lines. A line can also have the report's own row type as its description. */
  voucher: {
    bank: 'Pankki',
    receivables: 'Netto (siirtosaamisia vastaan)',
    fees: 'MobilePay-palkkiot',
    salesOfReference: (reference: string) => `Myynti, viite ${reference}`,
    salesWithoutReference: 'Myynti ilman viitettä',
    sales: 'Myynti',
    unknownType: 'Tuntematon rivityyppi – selvitä, mitä se on, ennen kuin kirjaat.',
  },
  summary: {
    transactions: 'Tiliotteen tapahtumat',
    totalRows: 'Rivejä yhteensä',
    removedRows: 'Poistetaan (MobilePay)',
    keptRows: 'Jää tiliotteelle',
    multiMonth: 'Tiliote kattaa useamman kuukauden.',
    multiMonthText: 'Tarkista, että tositteet kirjataan oikeille kuukausille.',
    settlements: 'Tilitykset tiliotteella',
    ok: (n: number) => `${n} täsmää`,
    difference: (n: number) => `${n} summa eroaa`,
    check: (n: number) => `${n} tarkistettava`,
    missing: (n: number) => `${n} ilman raporttia`,
    incomplete: (n: number) => `${n} odottaa laajempaa raporttia`,
    incompleteTitle: 'Raportti alkaa kesken tilitysjakson:',
    actionTitle: 'Vaatii toimenpiteen:',
    unknownType: (salesPoint: string, type: string, n: number, sum: string) =>
      `Myyntipaikka ${salesPoint}: tuntematon rivityyppi ${type} (${n} kpl, ${sum})`,
    noteTitle: 'Huomioitavaa:',
    otherMonths: (n: number) => `${n === 1 ? '1 tilitys' : `${n} tilitystä`} muilta kuukausilta, ei vaikutusta.`,
    duplicates: (n: number) => `${n === 1 ? '1 päällekkäinen rivi' : `${n} päällekkäistä riviä`} ohitettu.`,
    checkTitle: 'Tarkista ennen kirjausta:',
    suspects: (n: number, rows: string) =>
      `${n === 1 ? '1 tiliotteen rivi muistuttaa' : `${n} tiliotteen riviä muistuttaa`} MobilePay-tilitystä, mutta maksaja ei ole MobilePay. Se jää tiliotteelle: ${rows}.`,
    topUps: (n: number) => `${n} tilityksellä on saldon täydennys. Kirjaa lasku sen maksun yhteydessä.`,
    refunds: (n: number) => `${n === 1 ? '1 hyvitys' : `${n} hyvitystä`} raporteissa. Tarkista, että ne on kirjattu oikein.`,
    unknownRows: (n: number) =>
      `${n === 1 ? '1 tuntemattoman tyyppinen rivi' : `${n} tuntemattoman tyyppistä riviä`} raporteissa. Selvitä ne ennen kirjaamista.`,
    unpaid: (salesPoint: string, dates: string) => `Myyntipaikan ${salesPoint} rivejä ${dates} ei ole vielä tilitetty.`,
    ledgerErrors: 'Raportin rivejä ei voitu lukea:',
    gateClosed: 'Puhdistettua tiliotetta ja tositerivejä ei voi ladata:',
    download: 'Lataa puhdistettu tiliote',
    removed: (removed: number, kept: number) =>
      `Poistettu ${removed === 1 ? '1 MobilePay-rivi' : `${removed} MobilePay-riviä`}, jäljellä ${kept}.`,
    saved: 'Puhdistettu tiliote tallennettu',
    downloaded: 'Puhdistettu tiliote ladattu',
    saveFailed: 'Tiedostoa ei voitu tallentaa. Yritä uudelleen.',
    print: 'Tulosta',
  },
  reconciliation: {
    title: 'Täsmäytys',
    status: {
      ok: 'Täsmää',
      difference: 'Ero',
      check: 'Tarkistettava',
      missing: 'Ei raportissa',
      incomplete: 'Raportti alkaa kesken',
    },
    columns: {
      bookingDate: 'OP kirjauspäivä',
      salesPoint: 'Myyntipaikka',
      period: 'Jakso',
      statement: 'Tiliote',
      report: 'Raportti',
      difference: 'Ero',
      status: 'Tila',
    },
    reference: (reference: string) => `Viite ${reference}`,
    otherMonths: (n: number) => `Tilitykset muilta kuukausilta (${n}), ei vaikutusta`,
    otherMonthsText: 'Raporteissa on nämä tilitykset, mutta ne eivät kuulu tähän tiliotteeseen. Ne eivät ole mukana summissa.',
    unpaid: 'Tilittämättä',
    unpaidText: 'Näitä rivejä ei ole vielä tilitetty, eivätkä ne ole mukana summissa.',
    /** The amount follows. */
    periodNet: (salesPoint: string, dates: string) => `Myyntipaikka ${salesPoint}, ${dates}, netto`,
    suspects: 'Tunnistamattomat rivit',
    suspect: (payer: string) =>
      `Näyttää MobilePay-tilitykseltä, mutta maksaja on ${payer}. Jos MobilePay on vaihtanut nimeään, lisää nimi asetuksiin.`,
    noPayer: '(puuttuu)',
    totals: 'Summat myyntipaikoittain',
    previousYear: 'Edellisen vuoden myynnit (siirtosaamiset)',
    previousYearText: 'Nämä rivit kuuluvat edelliselle vuodelle, joten ne eivät ole mukana kuukauden summissa.',
    /** The line under the cards: "Kuukauden netto … + edellisen vuoden netto … = …. Tiliotteen MobilePay-rivit yhteensä …." */
    monthNet: 'Kuukauden netto',
    previousYearNet: 'edellisen vuoden netto',
    statementTotal: (sum: string) => `Tiliotteen MobilePay-rivit yhteensä ${sum}.`,
  },
  /** The card of one sales point. Texts that take a sales point are labels for screen readers, but for `title`. */
  card: {
    title: (salesPoint: string) => `Myyntipaikka ${salesPoint}`,
    grossSales: 'Myynti brutto',
    refunds: 'Hyvitykset',
    fees: 'Palkkiot',
    other: (type: string) => `Muu rivi: ${type}`,
    net: 'Netto',
    settlements: 'Tilityksiä',
    figureOf: (figure: string, salesPoint: string) => `${figure}, myyntipaikka ${salesPoint}`,
    copyFigure: (figure: string, sum: string) => `Kopioi ${figure}: ${sum}`,
    voucher: 'Tositerivit',
    voucherOf: (salesPoint: string) => `Tositerivit, myyntipaikka ${salesPoint}`,
    voucherClosed: 'Tositerivejä ei voi ladata – katso syy yhteenvedosta.',
    description: 'Selite',
    debit: 'Debet',
    credit: 'Kredit',
    debitOf: (description: string, salesPoint: string) => `debet ${description}, myyntipaikka ${salesPoint}`,
    creditOf: (description: string, salesPoint: string) => `kredit ${description}, myyntipaikka ${salesPoint}`,
    total: 'Yhteensä',
    totalBalanced: 'Yhteensä (debet = kredit)',
    chooseAccount: 'valitse tili Kitsaassa',
    byReference: 'Myynti viitteittäin',
    byReferenceOf: (salesPoint: string) => `Myynti viitteittäin, myyntipaikka ${salesPoint}`,
    reference: 'Viite',
    gross: 'Brutto',
    payments: 'Maksuja',
    referenceOf: (reference: string, salesPoint: string) => `viite ${reference}, myyntipaikka ${salesPoint}`,
    noReference: 'Ilman viitettä',
    noReferenceOf: (salesPoint: string) => `ilman viitettä, myyntipaikka ${salesPoint}`,
    showNoReference: (n: number) => `Ilman viitettä (${n}) – näytä maksut`,
    noMessage: '(ei viestiä)',
    refundOf: (date: string, salesPoint: string) => `hyvitys ${date}, myyntipaikka ${salesPoint}`,
    attachment: 'Lataa tositteen liite',
    attachmentOf: (salesPoint: string) => `Lataa tositteen liite, myyntipaikka ${salesPoint}`,
    attachmentClosed: 'Ei voi ladata – katso syy yhteenvedosta.',
    attachmentNote: 'Liite sisältää maksajien nimiä – säilytä se kirjanpidon liitteenä.',
    attachmentSaved: 'Liite tallennettu',
    attachmentDownloaded: 'Liite ladattu',
    attachmentFailed: 'Liitettä ei voitu tallentaa.',
  },
  /** Errors of the bookkeeping fields in the settings. */
  settings: {
    payerNames: 'Anna vähintään yksi maksajan nimi.',
    explanation: 'Anna tiliotteen selitys.',
    pattern: 'Lauseke ei ole kelvollinen.',
    patternGroup: 'Lausekkeesta puuttuu ryhmä (?<myyntipaikka>…).',
    typeName: 'Anna rivityypin nimi.',
    sameType: 'Sama nimi on jo toisella rivityypillä.',
    columnName: 'Anna sarakkeen nimi.',
  },
};

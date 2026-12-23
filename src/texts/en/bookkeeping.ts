import type { Texts } from '..';

export const bookkeeping: Texts['bookkeeping'] = {
  kinds: {
    statement: 'OP bank statement',
    report: 'MobilePay report',
    unknown: 'Unknown',
  },
  files: {
    read: 'Read',
    notUsed: 'Not used',
    checkColumns: 'Check the column names in the settings.',
    noSettlements: (types: string) =>
      `No settlements were found in the report. Row type missing from the settings: ${types}. If the report is in English or MobilePay has renamed a row type, enter the names in Settings → Bookkeeping → Row types (MobilePay report).`,
    checkTypes: 'Check the row types in the settings.',
    rows: (n: number) => (n === 1 ? '1 row' : `${n} rows`),
    salesPoints: (names: string) => `Sales points: ${names}`,
    remove: 'Remove',
    removeFile: (file: string) => `Remove ${file}`,
    readFailed: (file: string) => `The file ${file} could not be read.`,
    replaceStatement: (old: string, next: string) => `Replace the bank statement ${old} with the file ${next}?`,
    addStatement: 'Add the OP bank statement.',
    addReports: 'Add the MobilePay reports.',
    csv: 'CSV file',
  },
  errors: {
    unreadable: 'The file could not be read as a CSV file.',
    secondStatement: 'Only one bank statement at a time. Remove one of them.',
    unknownFile: (columns: string) =>
      `Unknown file. An OP bank statement or a MobilePay report was expected. Missing columns: ${columns}. At first the app looks for the Finnish column names. For a MobilePay report in English, change the names under MobilePay report in Settings → Bookkeeping.`,
    statementColumns: (columns: string) => `Column missing from the bank statement: ${columns}.`,
    statementDate: (column: string, value: string, line: number) =>
      `The value “${value}” in the bank statement column “${column}” cannot be read as a date (line ${line}).`,
    statementAmount: (column: string, value: string, line: number) =>
      `The value “${value}” in the bank statement column “${column}” cannot be read as an amount (line ${line}).`,
    reportColumns: (columns: string) => `Column missing from the report: ${columns}.`,
    reportMessage: (column: string) =>
      `The report has no ${column} column, so the payments cannot be divided between the standard references. Download the report again from the MobilePay portal and choose Personal information (Henkilökohtaiset tiedot) for the download. If the column has another name in your report, change the name in the settings.`,
    reportDate: (column: string, value: string, line: number) =>
      `The value “${value}” in the report column “${column}” cannot be read as a date (line ${line}).`,
    reportAmount: (column: string, value: string, line: number) =>
      `The value “${value}” in the report column “${column}” cannot be read as an amount (line ${line}).`,
    balanceInFile: (line: number, file: string) =>
      `The balance does not add up on line ${line} (file ${file}). The file has been edited or rows are missing.`,
    balanceBetweenFiles: (first: string, second: string) =>
      `The balance does not add up between the files ${first} and ${second}. There is a gap between the reports.`,
    rowOrder: (file: string) => `The order of the rows cannot be worked out (file ${file}). Download the report again.`,
    attachmentFormat: 'The reports are in different formats. Download the sales point’s report as one file, and the attachment can be made.',
  },
  matches: {
    missing: (salesPoint: string, date: string) =>
      `The bank statement has a settlement of ${date} for sales point ${salesPoint} that is not in the reports. Download a report for sales point ${salesPoint} that covers this date.`,
    incomplete: (salesPoint: string, date: string) =>
      `The report for sales point ${salesPoint} starts in the middle of a settlement period, so rows are missing from the settlement of ${date}. The cleaned statement and the voucher lines cannot be downloaded until you download a report that starts on an earlier date.`,
    sumDiffers: (salesPoint: string, date: string, report: string, statement: string) =>
      `For sales point ${salesPoint}, the amount of the settlement of ${date} in the report (${report}) does not match the bank statement (${statement}). Find out why before you download.`,
    topUp: (sum: string) =>
      `The balance was negative, and MobilePay invoices ${sum} separately. Book the invoice when it is paid.`,
    unknownType: (type: string, n: number, sum: string) =>
      `The settlement has an unknown row type ${type} (${n === 1 ? '1 row' : `${n} rows`}, ${sum}).`,
    totalsDiffer: (removed: string, voucher: string) =>
      `The total of the MobilePay rows to be removed from the bank statement (${removed}) does not match the net total of the voucher lines (${voucher}). The cleaned statement and the voucher lines cannot be downloaded.`,
  },
  voucher: {
    bank: 'Bank',
    receivables: 'Net (against accrued receivables)',
    fees: 'MobilePay fees',
    salesOfReference: (reference: string) => `Sales, reference ${reference}`,
    salesWithoutReference: 'Sales without a reference',
    sales: 'Sales',
    unknownType: 'Unknown row type. Find out what it is before you book it.',
  },
  summary: {
    transactions: 'Transactions on the statement',
    totalRows: 'Rows in total',
    removedRows: 'To be removed (MobilePay)',
    keptRows: 'Left on the statement',
    multiMonth: 'The bank statement covers more than one month.',
    multiMonthText: 'Check that the vouchers are booked in the right months.',
    settlements: 'Settlements on the bank statement',
    ok: (n: number) => (n === 1 ? '1 matches' : `${n} match`),
    difference: (n: number) => `${n} with a different amount`,
    check: (n: number) => `${n} to check`,
    missing: (n: number) => `${n} without a report`,
    incomplete: (n: number) => `${n} waiting for a longer report`,
    incompleteTitle: 'The report starts in the middle of a settlement period:',
    actionTitle: 'Needs action:',
    unknownType: (salesPoint: string, type: string, n: number, sum: string) =>
      `Sales point ${salesPoint}: unknown row type ${type} (${n === 1 ? '1 row' : `${n} rows`}, ${sum})`,
    noteTitle: 'Please note:',
    otherMonths: (n: number) => `${n === 1 ? '1 settlement' : `${n} settlements`} from other months, no effect.`,
    duplicates: (n: number) => `${n === 1 ? '1 duplicate row' : `${n} duplicate rows`} skipped.`,
    checkTitle: 'Check before booking:',
    suspects: (n: number, rows: string) =>
      n === 1
        ? `1 row on the bank statement looks like a MobilePay settlement, but the payer is not MobilePay. It stays on the statement: ${rows}.`
        : `${n} rows on the bank statement look like MobilePay settlements, but the payer is not MobilePay. They stay on the statement: ${rows}.`,
    topUps: (n: number) =>
      `${n === 1 ? '1 settlement has' : `${n} settlements have`} a balance top-up. Book the invoice when it is paid.`,
    refunds: (n: number) =>
      n === 1
        ? '1 refund in the reports. Check that it is booked correctly.'
        : `${n} refunds in the reports. Check that they are booked correctly.`,
    unknownRows: (n: number) =>
      n === 1
        ? '1 row of an unknown type in the reports. Find out what it is before booking.'
        : `${n} rows of an unknown type in the reports. Find out what they are before booking.`,
    unpaid: (salesPoint: string, dates: string) => `The rows of sales point ${salesPoint} for ${dates} have not been settled yet.`,
    ledgerErrors: 'The rows of the report could not be read:',
    gateClosed: 'The cleaned statement and the voucher lines cannot be downloaded:',
    download: 'Download cleaned statement',
    removed: (removed: number, kept: number) =>
      `${removed === 1 ? '1 MobilePay row' : `${removed} MobilePay rows`} removed, ${kept} left.`,
    saved: 'Cleaned statement saved',
    downloaded: 'Cleaned statement downloaded',
    saveFailed: 'The file could not be saved. Try again.',
    print: 'Print',
  },
  reconciliation: {
    title: 'Reconciliation',
    status: {
      ok: 'Matches',
      difference: 'Difference',
      check: 'To check',
      missing: 'Not in the reports',
      incomplete: 'Report starts mid-period',
    },
    columns: {
      bookingDate: 'OP booking date',
      salesPoint: 'Sales point',
      period: 'Period',
      statement: 'Statement',
      report: 'Report',
      difference: 'Difference',
      status: 'Status',
    },
    reference: (reference: string) => `Reference ${reference}`,
    otherMonths: (n: number) => `Settlements from other months (${n}), no effect`,
    otherMonthsText: 'The reports have these settlements, but they do not belong to this bank statement. They are not included in the totals.',
    unpaid: 'Not settled yet',
    unpaidText: 'These rows have not been settled yet, and they are not included in the totals.',
    periodNet: (salesPoint: string, dates: string) => `Sales point ${salesPoint}, ${dates}, net`,
    suspects: 'Unrecognised rows',
    suspect: (payer: string) =>
      `Looks like a MobilePay settlement, but the payer is ${payer}. If MobilePay has changed its name, add the name in the settings.`,
    noPayer: '(missing)',
    totals: 'Totals by sales point',
    previousYear: 'Sales of the previous year (accrued receivables)',
    previousYearText: 'These rows belong to the previous year, so they are not included in the month’s totals.',
    monthNet: 'Net for the month',
    previousYearNet: 'net for the previous year',
    statementTotal: (sum: string) => `Total of the MobilePay rows on the bank statement: ${sum}.`,
  },
  card: {
    title: (salesPoint: string) => `Sales point ${salesPoint}`,
    grossSales: 'Gross sales',
    refunds: 'Refunds',
    fees: 'Fees',
    other: (type: string) => `Other row: ${type}`,
    net: 'Net',
    settlements: 'Settlements',
    figureOf: (figure: string, salesPoint: string) => `${figure}, sales point ${salesPoint}`,
    copyFigure: (figure: string, sum: string) => `Copy ${figure}: ${sum}`,
    voucher: 'Voucher lines',
    voucherOf: (salesPoint: string) => `Voucher lines, sales point ${salesPoint}`,
    voucherClosed: 'The voucher lines cannot be downloaded. See the reason in the summary.',
    description: 'Description',
    debit: 'Debit',
    credit: 'Credit',
    debitOf: (description: string, salesPoint: string) => `debit ${description}, sales point ${salesPoint}`,
    creditOf: (description: string, salesPoint: string) => `credit ${description}, sales point ${salesPoint}`,
    total: 'Total',
    totalBalanced: 'Total (debit = credit)',
    chooseAccount: 'choose the account in Kitsas',
    byReference: 'Sales by reference',
    byReferenceOf: (salesPoint: string) => `Sales by reference, sales point ${salesPoint}`,
    reference: 'Reference',
    gross: 'Gross',
    payments: 'Payments',
    referenceOf: (reference: string, salesPoint: string) => `reference ${reference}, sales point ${salesPoint}`,
    noReference: 'Without a reference',
    noReferenceOf: (salesPoint: string) => `without a reference, sales point ${salesPoint}`,
    showNoReference: (n: number) => `Without a reference (${n}) – show payments`,
    noMessage: '(no message)',
    refundOf: (date: string, salesPoint: string) => `refund ${date}, sales point ${salesPoint}`,
    attachment: 'Download voucher attachment',
    attachmentOf: (salesPoint: string) => `Download voucher attachment, sales point ${salesPoint}`,
    attachmentClosed: 'Cannot be downloaded. See the reason in the summary.',
    attachmentNote: 'The attachment contains payers’ names. Keep it as an attachment in the bookkeeping.',
    attachmentSaved: 'Attachment saved',
    attachmentDownloaded: 'Attachment downloaded',
    attachmentFailed: 'The attachment could not be saved.',
  },
  settings: {
    payerNames: 'Enter at least one payer name.',
    explanation: 'Enter the explanation on the bank statement.',
    pattern: 'The expression is not valid.',
    patternGroup: 'The expression has no (?<myyntipaikka>…) group.',
    typeName: 'Enter the name of the row type.',
    sameType: 'Another row type already has this name.',
    columnName: 'Enter the name of the column.',
  },
};

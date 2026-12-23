import type { Texts } from '..';

export const taxman: Texts['taxman'] = {
  blocked: {
    noDue: 'No due date. Add one in Standard references.',
    noLinks: 'No payment links. Make a link for the event, so that the app knows the price.',
    notYet: 'The due date has not passed yet.',
  },
  events: {
    unchecked: 'Unchecked',
    empty: 'No unchecked events. Add an event in Standard references.',
    checked: (n: number) => `Checked (${n})`,
    close: 'Close without checking',
    closeOf: (event: string) => `Close without checking: ${event}`,
    closeQuestion: (event: string, decisions: number) =>
      `Close ${event} without checking? The event is marked as checked, and its saved decisions (${decisions}) are deleted.`,
    reopen: 'Reopen',
    reopenOf: (event: string) => `Reopen: ${event}`,
    reopenQuestion: (event: string, payments: number) =>
      `Reopen ${event}? ${payments === 1 ? '1 payment linked from elsewhere becomes' : `${payments} payments linked from elsewhere become`} available to other events again.`,
  },
  download: {
    chooseEvent: 'Choose at least one event first.',
    title: (dates: string) => `Download the files for ${dates}`,
    statement: (dates: string) =>
      `OP: download the account transactions for ${dates} as a CSV file. The bank statement is optional, but bank transfers are not checked without it.`,
    report: (salesPoint: string) =>
      `MobilePay: download the report of the sales point ${salesPoint} for the same dates and choose Personal information (Henkilökohtaiset tiedot) for the download.`,
    reports: (salesPoints: string, last: string) =>
      `MobilePay: download the reports of the sales points ${salesPoints} and ${last} for the same dates and choose Personal information (Henkilökohtaiset tiedot) for the download.`,
    today:
      'Today’s payments may still be missing, and bank transfers usually appear in OP on the next banking day. If you are still waiting for payments, run the check again later.',
  },
  files: {
    missingColumn: (column: string) =>
      `The report has no ${column} column, which Payment tracking needs. Download the report again and choose Personal information (Henkilökohtaiset tiedot) for the download. If the column has another name in your report, change the name in the settings.`,
    coverage: (dates: string) => `The rows of the file only cover ${dates}. Check that you downloaded the whole period.`,
  },
  notices: {
    noFile: 'Add the MobilePay report or the OP bank statement.',
    noStatement:
      'Bank transfers were not checked, because the OP bank statement has not been added. Those who paid by bank transfer are shown as unpaid.',
    noReport: 'MobilePay payments were not checked, because the MobilePay report has not been added.',
    unknownTypes: (n: number) =>
      n === 1
        ? 'The report has 1 row of an unknown type, which was not checked.'
        : `The report has ${n} rows of an unknown type, which were not checked.`,
    otherEvents: (n: number) =>
      n === 1
        ? '1 payment belongs to an event or a standard reference that was not chosen.'
        : `${n} payments belong to events or standard references that were not chosen.`,
    notReady: (n: number) =>
      n === 1
        ? '1 payment belongs to a chosen event whose registrations are missing or not ready.'
        : `${n} payments belong to chosen events whose registrations are missing or not ready.`,
    used: (n: number, events: string) =>
      `${n === 1 ? '1 payment has' : `${n} payments have`} already been used in checked events: ${events}.`,
  },
  registrations: {
    title: (event: string) => `${event}: Registrations`,
    drop: 'Drop the Forms export here (.xlsx or .csv)',
    choose: 'Choose file',
    change: 'Change file',
    chooseFor: (event: string) => `Choose the registration file: ${event}`,
    missing: 'Add the registrations of the event.',
    unreadable: 'The registration file could not be read. Save it in Excel format (.xlsx) or as CSV.',
    notReady: 'Choose the roles of the columns. The payments are then checked.',
    notConfirmed: 'Check the amounts of the price categories and confirm them. The payments are then checked.',
    noName: (row: number) => `A registrant has no name. (row ${row})`,
    sameEmail: (email: string) => `The same email address has registered more than once. (${email})`,
    noAmount: (answer: string) => `The price category “${answer}” has no amount.`,
    otherAmount: (sum: string) => `The expected amount ${sum} is not one of the prices in the event’s links.`,
  },
  mapping: {
    anonymous: 'The form does not require signing in. The names are taken from the fields of the form, and not everyone has an email address.',
    usesTemplate: (name: string) => `Using the template “${name}”.`,
    title: (event: string, responses: number) => `${event}: registrations (${responses === 1 ? '1 response' : `${responses} responses`})`,
    roles: {
      ignore: 'Ignore',
      email: 'Email',
      name1: 'Name, source 1',
      name2: 'Name, source 2',
      name3: 'Name, source 3',
      price: 'Price category',
      payerName: 'Payer’s name',
      id: 'ID',
    },
    column: 'Column',
    examples: 'Examples',
    role: 'Role',
    roleOf: (column: string) => `Role: ${column}`,
    login: '(sign-in)',
    priceTitle: (column: string) => `Price category: ${column}`,
    answer: 'Answer',
    blank: '(blank)',
    amount: 'Amount',
    amountOf: (column: string, answer: string) => `Amount: ${column}, ${answer}`,
    suggestedAmountOf: (column: string, answer: string) => `Amount: ${column}, ${answer} (suggestion)`,
    suggestion: 'suggestion',
    confirm: 'Confirm amounts',
    confirmed: 'Amounts confirmed.',
    preview: (n: number) => `Preview (${n === 1 ? '1 registrant' : `${n} registrants`})`,
    expected: 'Expected amount',
    more: (n: number) => `… and ${n} more`,
    saveTemplate: 'Save as a template',
    templateName: 'Template name',
    noTemplateName: 'Enter a name for the template.',
  },
  reasons: {
    tie: 'Two equally good options.',
    linked: (event: string) => `The payment is already linked to the event ${event}.`,
    during: (event: string) => `The payment came during the period of the event ${event}.`,
    otherReference: (event: string) => `The payment has the reference of the event ${event}.`,
    otherSalesPoint: (event: string) => `The payment came to a sales point that is not in the links of the event ${event}.`,
    openEvent: (event: string) =>
      `The same reference has an open event, ${event}. Check which of the two the payment belongs to.`,
    directLinks: 'The reference also has links without an event. Check what the payment is for.',
    severalReferences: 'The payment has the references of several events.',
  },
  amounts: {
    short: (paid: string, expected: string, missing: string) => `Paid ${paid} of ${expected}. ${missing} is missing.`,
    double: 'Paid twice. Refund the extra payment.',
    multiple: (paid: string) => `The payment is ${paid}. Was it for more than one ticket?`,
    over: (paid: string, expected: string) => `Paid ${paid}, expected ${expected}.`,
  },
  statuses: {
    paid: 'Paid',
    short: 'Underpaid',
    double: 'Paid twice',
    multiple: 'Several tickets?',
    over: 'Overpaid',
    unchecked: 'Amount not checked',
    resolved: 'Resolved',
    unpaid: 'Unpaid',
  },
  tiers: {
    certain: 'Certain',
    likely: 'Likely',
    weak: 'Weak',
    none: 'No match',
  },
  transfer: 'Bank transfer',
  columns: {
    name: 'Name',
    amount: 'Amount',
    date: 'Date',
    channel: 'Channel',
    message: 'Message',
    actions: 'Actions',
    tier: 'Match',
    payer: 'Payer',
    suggestion: 'Suggestion',
    reason: 'Reason',
    email: 'Email',
    expected: 'Expected',
    status: 'Status',
    payments: 'Payments',
    info: 'Details',
    note: 'Note',
  },
  lists: {
    suggestions: 'Suggestions to confirm',
    weak: 'Weak suggestions',
    rejected: 'Rejected suggestions',
    unpaid: 'Unpaid',
    unregistered: 'Paid without registering',
    deviations: 'Amounts that differ',
    resolved: 'Resolved',
    paid: 'Paid',
  },
  unmatched: {
    title: 'Payments without a reference that match no registrant',
    table: 'Payments without a reference',
  },
  decisions: {
    accept: 'Accept',
    acceptOne: (name: string) => `Accept: ${name}`,
    acceptOf: (name: string, payer: string) => `Accept: ${name}, payer ${payer}`,
    reject: 'Reject',
    rejectOf: (payer: string) => `Reject suggestion, payer ${payer}`,
    rejected: 'Rejected suggestion',
    undoRejectOf: (payer: string) => `Undo rejection: ${payer}`,
    link: 'Link',
    linkTo: 'Link to a registrant…',
    registrant: 'Registrant',
    chooseRegistrant: 'Choose a registrant',
    undoLinkOf: (name: string, amount: string) => `Undo link: ${name}, ${amount}`,
    notTheirs: 'Not for this person',
    notTheirsOf: (name: string, amount: string) => `Not for this person: ${name}, ${amount}`,
    resolve: 'Mark as resolved…',
    undoResolveOf: (name: string) => `Undo resolved: ${name}`,
    note: 'Note',
    noteOf: (name: string) => `Note: ${name}`,
    automatic: 'automatic',
    byDecision: 'by decision',
    resolvedRegistrant: 'Registrant',
    resolvedPayment: (amount: string) => `Payment ${amount}`,
    clear: 'Delete saved decisions',
    clearOf: (event: string) => `Delete saved decisions: ${event}`,
    clearQuestion: (event: string, n: number) => `Delete the saved decisions (${n}) of the event ${event}?`,
  },
  conflict: {
    title: (events: string, counted: string) =>
      `The same payment has been decided in several events (${events}). It is counted in the event ${counted}. Delete the extra decision.`,
    remove: 'Delete extra decision',
    removeOf: (payer: string) => `Delete extra decision: ${payer}`,
    question: (events: string, counted: string) =>
      `Delete the decision about the payment in the following events: ${events}? The payment is then counted only in the event ${counted}.`,
    notChosen: (event: string) => `The event ${event} is not chosen, so you cannot see its decision now.`,
  },
  messages: {
    copy: 'Copy message',
    copyOf: (name: string) => `Copy message: ${name}`,
    copied: 'Message copied',
    copyReminder: 'Copy reminder message',
    copyCollection: 'Copy collection message',
    inRows: 'Message in the rows',
    copyEmails: 'Copy emails (BCC)',
    copyShortEmails: 'Copy emails of those who paid too little (BCC)',
    emailsCopied: 'Emails copied',
    copyAnyway: 'The OP bank statement has not been added, so those who paid by bank transfer are on the list. Copy anyway?',
    unpaidWithoutEmail: (n: number) =>
      `${n === 1 ? '1 unpaid registrant has' : `${n} unpaid registrants have`} no email address:`,
    shortWithoutEmail: (n: number) =>
      `${n === 1 ? '1 underpaid registrant has' : `${n} underpaid registrants have`} no email address:`,
    copyList: 'Copy list',
    listCopied: 'List copied',
  },
  summary: {
    waiting: 'The results appear here when the payment files and the registrations have been added.',
    expected: 'Expected',
    registrants: (n: number) => (n === 1 ? '(1 registrant)' : `(${n} registrants)`),
    received: 'Received',
    withReference: (n: number) => `MobilePay with a reference, ${n === 1 ? '1 payment' : `${n} payments`}:`,
    withoutReference: (n: number) => `MobilePay without a reference, ${n === 1 ? '1 payment' : `${n} payments`}:`,
    transfers: (n: number) => `Bank transfers, ${n === 1 ? '1 payment' : `${n} payments`}:`,
    severalReferences: (n: number) => `Also with the references of several events, ${n === 1 ? '1 payment' : `${n} payments`}:`,
    resolvedPayments: (n: number) => `Also marked as resolved, ${n === 1 ? '1 payment' : `${n} payments`}:`,
    figures: {
      expected: 'expected',
      received: 'received',
      withReference: 'MobilePay with a reference',
      withoutReference: 'MobilePay without a reference',
      transfers: 'bank transfers',
      severalReferences: 'with the references of several events',
      resolvedPayments: 'payments marked as resolved',
    },
    resolvedRegistrants: (n: number) => `Registrants marked as resolved: ${n} (not included in the expected amount).`,
    unmapped: (n: number) =>
      n === 1
        ? '1 registrant has no amount in the column mapping, so the amount was not checked.'
        : `${n} registrants have no amount in the column mapping, so their amounts were not checked.`,
    paid: (n: number) => `${n} paid`,
    suggestions: (n: number) => `${n} to confirm`,
    unpaid: (n: number) => `${n} unpaid`,
    unregistered: (n: number) => `${n} without registering`,
    deviations: (n: number) => (n === 1 ? '1 amount that differs' : `${n} amounts that differ`),
    bookkeeping:
      'In “Sales by reference” in Bookkeeping, MobilePay payments whose message has more than the reference are on the row “Without a reference”.',
    markChecked: 'Mark as checked',
    markCheckedOf: (event: string) => `Mark as checked: ${event}`,
    markCheckedQuestion: (event: string, decisions: number) =>
      `Mark ${event} as checked? The event’s saved decisions (${decisions}) are deleted.`,
  },
  debts: {
    stillOpen: 'The collection case is still open.',
    differs: (amount: string, missing: string) => `In Collection ${amount} · now missing ${missing}`,
    contacted: (amount: string, date: string) => `In Collection · ${amount} · last contact ${date}`,
    notContacted: (amount: string) => `In Collection · ${amount} · no contact`,
    ambiguous: 'The same email address has an open collection case. Check it in Collection.',
    sharedEmail: 'Several registrants have the same email address. Check that the mark belongs to this person.',
    open: 'Open in Collection',
    openOf: (name: string) => `Open in Collection: ${name}`,
    updateAmount: 'Update amount in Collection',
    updateAmountOf: (name: string) => `Update amount in Collection: ${name}`,
    move: 'Move to Collection',
    moveOf: (name: string) => `Move to Collection: ${name}`,
    moveAll: 'Move all to Collection',
    moveShort: 'Move those who paid too little to Collection',
    moved: (n: number) => `Moved to Collection: ${n}.`,
    noAmount: (n: number) =>
      n === 1
        ? '1 registrant has no amount and was not moved.'
        : `${n} registrants have no amount and were not moved.`,
    paidWithCase: (n: number) =>
      n === 1 ? '1 person who has paid still has an open collection case.' : `${n} people who have paid still have an open collection case.`,
    paidUnclear: (n: number) =>
      `${n === 1 ? '1 person who has' : `${n} people who have`} paid may have an open collection case. Check in Collection.`,
    casesWithoutRegistrant: (n: number) =>
      n === 1
        ? '1 collection case is not found in the registrations. Check it in Collection.'
        : `${n} collection cases are not found in the registrations. Check them in Collection.`,
    leftOut: (n: number) =>
      n === 1
        ? '1 unpaid or underpaid registrant is not in Collection. The details of this person are not kept.'
        : `${n} unpaid or underpaid registrants are not in Collection. Their details are not kept.`,
    noStatement: 'The OP bank statement has not been added, so those who paid by bank transfer are on the list.',
    noReport: 'The MobilePay report has not been added, so those who paid with MobilePay are on the list.',
    openSuggestions: (n: number) =>
      `The event has ${n === 1 ? '1 suggestion' : `${n} suggestions`} to confirm, so someone on the list may have paid already.`,
    moveAnyway: 'Move to Collection anyway?',
  },
};

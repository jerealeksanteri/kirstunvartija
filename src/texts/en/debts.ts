import type { Texts } from '..';

export const debts: Texts['debts'] = {
  errors: {
    nothing: 'Enter an amount over 0 €. If everything has been paid, choose Mark as paid.',
    date: 'Enter a date.',
    future: 'The date cannot be in the future.',
  },
  resolvedNotes: {
    paid: 'Paid (Collection)',
    waived: 'Waived',
  },
  contactTypes: {
    reminder: 'Reminder',
    collection: 'Collection',
    other: 'Other',
  },
  open: (n: number) => `${n} open`,
  notExported: (n: number) =>
    n === 1
      ? '1 open collection case is not included in the file. Deal with it before the treasurer changes.'
      : `${n} open collection cases are not included in the file. Deal with them before the treasurer changes.`,
  empty: 'No open collection cases. Move an unpaid registrant to Collection from the results of Payment tracking.',
  groups: {
    waiting: 'Waiting for payment',
    none: 'No contact',
  },
  selectAll: 'Select all',
  selectAllOf: (group: string) => `Select all: ${group}`,
  selected: (n: number) => `Selected (${n})`,
  selectedWithoutEmail: (n: number) =>
    `${n === 1 ? '1 selected person has' : `${n} selected people have`} no email address:`,
  row: {
    event: (event: string, reference: string) => `${event} · reference ${reference}`,
    noEmail: 'No email address',
    others: (events: string) => `Also open: ${events}`,
    copyName: (name: string) => `Copy name: ${name}`,
    copyAmount: (amount: string) => `Copy amount: ${amount}`,
    copyReference: (reference: string) => `Copy reference: ${reference}`,
    messageOf: (name: string) => `Message: ${name}`,
    editOf: (name: string) => `Edit: ${name}`,
  },
  form: {
    date: 'Date',
    type: 'Type',
    amount: 'Amount (€)',
    note: 'Note',
  },
  contact: {
    record: 'Record contact…',
    recordOf: (name: string) => `Record contact: ${name}`,
    recordSelected: 'Record contact for the selected people',
    removeOf: (contact: string) => `Delete contact: ${contact}`,
    removeQuestion: (contact: string) => `Delete the contact ${contact}?`,
  },
  close: {
    paid: 'Mark as paid',
    paidOf: (name: string) => `Mark as paid: ${name}`,
    paidQuestion: (name: string, event: string, amount: string) =>
      `Mark as paid: ${name}, ${event}, ${amount}? The details of the case are deleted and cannot be restored.`,
    paidDone: 'Marked as paid. Details deleted.',
    waived: 'Waive',
    waivedOf: (name: string) => `Waive: ${name}`,
    waivedQuestion: (name: string, event: string, amount: string) =>
      `Waive: ${name}, ${event}, ${amount}? The details of the case are deleted and cannot be restored.`,
    waivedDone: 'Waived. Details deleted.',
    resolve: 'Also mark as resolved in Payment tracking',
    resolveHint:
      'The person then does not return to the unpaid registrants. Payment tracking keeps an identifier of the person, usually the email address, sometimes the name, until the event is marked as checked.',
  },
};

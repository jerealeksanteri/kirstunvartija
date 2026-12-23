import type { Texts } from '..';

export const common: Texts['common'] = {
  cancel: 'Cancel',
  ok: 'OK',
  save: 'Save',
  edit: 'Edit',
  remove: 'Delete',
  copy: 'Copy',
  retry: 'Try again',
  undo: 'Undo',
  and: 'and',
  quoted: (text: string) => `“${text}”`,
  linkOpenFailed: 'The link could not be opened. Copy it and open it in a browser.',
  copied: 'Copied',
  copyFailed: 'Copying failed.',
  nothingToCopy: 'Nothing to copy.',
  copyBlocked: 'The browser blocked copying. Select the text and copy it yourself.',
  closeNotice: 'Close notification',
  saveFailed: 'The changes could not be saved. Do not close the app until saving succeeds.',
  tools: {
    links: 'Payment links',
    references: 'Standard references',
    bookkeeping: 'Bookkeeping',
    taxman: 'Payment tracking',
    debts: 'Collection',
  },
};

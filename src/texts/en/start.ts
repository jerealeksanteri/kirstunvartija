import type { Texts } from '..';

export const start: Texts['start'] = {
  titles: {
    failed: 'The database could not be opened.',
    locked: 'The app is already open in another window.',
    newer: 'The data was saved with a newer version. Update the app.',
    migration: 'The old data could not be moved. Nothing has been lost. Try again.',
    missing: 'The database cannot be found, although it has been on this computer.',
  },
  backup: 'If you have a backup, close the app, copy the file to the place shown below and open the app again.',
  file: (path: string) => `File: ${path}`,
  reason: (detail: string) => `Reason: ${detail}`,
  restore: 'Restore the old settings and links',
  fresh: 'Start from scratch',
  freshQuestion: 'Start from scratch? The app creates a new, empty database.',
  crashTitle: 'The app could not be started.',
  crashText: 'Close the app and open it again.',
  guideFile: 'user-guide.md',
  guideSection: 'the-database-is-damaged-or-missing',
  openGuide: 'Open the user guide in the browser',
  guideAt: (url: string) => `User guide: ${url}`,
  guideTitle: 'User guide',
  version: (app: string, version: string) => `${app}, version ${version}`,
  moved: {
    rows: (refs: number, events: number, links: number) =>
      `Data moved: ${refs === 1 ? '1 standard reference' : `${refs} standard references`}, ${events === 1 ? '1 event' : `${events} events`} and ${links === 1 ? '1 link' : `${links} links`}. Check them in Standard references.`,
    skipped: (n: number) => `${n === 1 ? '1 old item' : `${n} old items`} could not be moved.`,
    skippedRefs: (references: string) => `Check the standard references: ${references}.`,
    skippedUnnamed: (n: number) => `${n === 1 ? 'The standard reference of 1 item' : `The standard references of ${n} items`} cannot be read from the data.`,
    settingsLost: 'The old settings could not be read. Enter them again.',
    ok: 'Got it',
  },
};

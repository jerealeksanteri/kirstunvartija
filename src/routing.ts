export type Route =
  | { view: 'menu' }
  | { view: 'links' }
  | { view: 'bookkeeping' }
  | { view: 'settings'; template: boolean };

/** #/ = menu, #/linkit = payment links, #/kirjanpito = bookkeeping, #/asetukset[/pohja] = settings. */
export function parseRoute(hash: string): Route {
  switch (hash) {
    case '#/linkit': return { view: 'links' };
    case '#/kirjanpito': return { view: 'bookkeeping' };
    case '#/asetukset': return { view: 'settings', template: false };
    case '#/asetukset/pohja': return { view: 'settings', template: true };
    default: return { view: 'menu' };
  }
}

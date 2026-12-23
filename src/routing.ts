export type Route =
  | { view: 'menu' }
  | { view: 'links' }
  | { view: 'references' }
  | { view: 'bookkeeping' }
  | { view: 'taxman' }
  /** `debt`: the id of the case to go to. */
  | { view: 'debts'; debt: string | null }
  | { view: 'settings'; template: boolean }
  | { view: 'help'; section: string | null };

/** #/ = menu, #/linkit = payment links, #/viitteet = Vakioviitteet, #/kirjanpito = bookkeeping, #/maksuvalvonta = Maksuvalvonta, #/perinta[/<id>] = Perintä, #/asetukset[/pohja] = settings, #/ohje[/<id>] = user guide. */
export function parseRoute(hash: string): Route {
  if (hash === '#/ohje') return { view: 'help', section: null };
  if (hash.startsWith('#/ohje/') && hash.length > 7) return { view: 'help', section: safeDecode(hash.slice(7)) };
  if (hash.startsWith('#/perinta/') && hash.length > 10) return { view: 'debts', debt: safeDecode(hash.slice(10)) };
  switch (hash) {
    case '#/linkit': return { view: 'links' };
    case '#/viitteet': return { view: 'references' };
    case '#/kirjanpito': return { view: 'bookkeeping' };
    case '#/maksuvalvonta': return { view: 'taxman' };
    case '#/perinta': return { view: 'debts', debt: null };
    case '#/asetukset': return { view: 'settings', template: false };
    case '#/asetukset/pohja': return { view: 'settings', template: true };
    default: return { view: 'menu' };
  }
}

function safeDecode(s: string): string {
  try { return decodeURIComponent(s); } catch { return s; }
}

/** The app in a browser, for development only: the data lives as long as the tab, and the old localStorage data is left alone. */

import { emptyData, type AppData } from '../domain/data';
import type { StartResult } from './startup';
import { createStore, type AppStore } from './store';

const KEY = 'kirstunvartija-preview';

function load(session: Storage): AppData {
  try {
    const data = JSON.parse(session.getItem(KEY) ?? 'null') as Partial<AppData> | null;
    const lists = [data?.refs, data?.events, data?.links, data?.used];
    return lists.every(Array.isArray) && data?.taxman?.version === 1 ? { ...emptyData(), ...data } : emptyData();
  } catch {
    return emptyData();
  }
}

export function startPreview(session: Storage): StartResult {
  // The whole data is stored each time, whatever the batch was.
  const store: AppStore = createStore(load(session), async () => session.setItem(KEY, JSON.stringify(store.data)));
  return { ok: true, store, report: null, reportShown: () => {} };
}

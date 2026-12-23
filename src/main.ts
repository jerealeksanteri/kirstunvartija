import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import './styles/index.css';

import { runApp, type RunningApp } from './app';
import { DEFAULT_ACCENT_ID } from './domain/accents';
import { newId } from './domain/settings';
import { parseRoute } from './routing';
import { openTauriDb } from './services/db/tauri';
import { startLanguage, storeLanguage } from './services/language';
import { browserLegacy } from './services/legacy';
import { isDesktop } from './services/platform';
import { startPreview } from './services/preview';
import { reason } from './services/reason';
import { start, type StartChoice, type StartResult } from './services/startup';
import type { AppStore } from './services/store';
import { setLanguage } from './texts';
import { applyAccent, initModeSwitch } from './ui/appearance';
import { askConfirm } from './ui/confirm';
import { byId } from './ui/dom';
import { initLanguageSwitch } from './ui/language-switch';
import { fillPage } from './ui/page-texts';
import { createStartView } from './ui/start-view';
import { toast } from './ui/toast';

async function openData(choice: StartChoice): Promise<StartResult> {
  try {
    if (!isDesktop) return startPreview(window.sessionStorage);
    return await start({ open: openTauriDb, legacy: browserLegacy(window.localStorage), newId }, choice);
  } catch (error) {
    // Reading window.localStorage can itself throw.
    console.error(error);
    return { ok: false, failure: { kind: 'failed', path: '', detail: reason(error), canRestore: false, oldData: false } };
  }
}

let opening: Promise<void> | null = null;
/** Both stay null until the data is open; `app` also when the app failed after that. */
let store: AppStore | null = null;
let app: RunningApp | null = null;

/** Two starts at the same time could clear rows that the other one has just written, so there is never more than one. */
function boot(choice: StartChoice): Promise<void> {
  opening ??= openData(choice).then((result) => {
    if (result.ok) {
      // `opening` stays set: whatever happens in the app, the database is not opened again.
      startView.hide();
      store = result.store;
      try {
        app = runApp(result.store, result);
      } catch (error) {
        console.error(error);
        // The app may have shown a view before the error.
        for (const view of document.querySelectorAll('main')) view.hidden = true;
        byId('settings-link').hidden = byId('help-link').hidden = true;
        startView.showCrash(reason(error));
      }
      return;
    }
    opening = null;
    startView.show(result.failure);
  });
  return opening;
}

/** Loads the page again at the same view, but the guide from its start: the headings' ids are not the same in every language. */
function reload(): void {
  if (parseRoute(location.hash).view === 'help') history.replaceState(null, '', '#/ohje');
  // Otherwise the browser would scroll to where the old page was.
  history.scrollRestoration = 'manual';
  location.reload();
}

const storage = () => window.localStorage;

// First of all, because every text is read in the chosen language; before `boot`, which leaves keys of its own.
setLanguage(startLanguage(storage, navigator.language));
// Before anything else touches the page: some of the texts are replaced later.
fillPage();

const startView = createStartView((choice) => void boot(choice));

initModeSwitch(byId<HTMLFieldSetElement>('theme-switch'));
initLanguageSwitch(byId<HTMLFieldSetElement>('language-switch'), {
  unsaved: () => app?.unsaved() ?? { files: false, form: false },
  ask: askConfirm,
  async settled() {
    await opening;
    await store?.saves.idle();
    return store?.saves.status !== 'failed';
  },
  store: (next) => storeLanguage(storage, next),
  tell: (message) => toast(message, { tone: 'error' }),
  reload,
});
applyAccent(DEFAULT_ACCENT_ID);
byId('preview-notice').hidden = isDesktop;

// The skip link must not change the hash (that would switch views); focus the visible page instead.
document.querySelector('.skip-link')?.addEventListener('click', (e) => {
  e.preventDefault();
  document.querySelector<HTMLElement>('main:not([hidden])')?.focus();
});

// A file dropped anywhere but a drop zone must not make the webview open it in place of the app.
for (const type of ['dragover', 'drop'] as const) {
  document.addEventListener(type, (e) => {
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
  });
}

void boot('normal');

import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import './styles/index.css';

import { runApp } from './app';
import { DEFAULT_ACCENT_ID } from './domain/accents';
import { newId } from './domain/settings';
import { openTauriDb } from './services/db/tauri';
import { browserLegacy } from './services/legacy';
import { isDesktop } from './services/platform';
import { startPreview } from './services/preview';
import { reason } from './services/reason';
import { start, type StartChoice, type StartResult } from './services/startup';
import { applyAccent, initModeSwitch } from './ui/appearance';
import { byId } from './ui/dom';
import { fillPage } from './ui/page-texts';
import { createStartView } from './ui/start-view';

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

/** Two starts at the same time could clear rows that the other one has just written, so there is never more than one. */
function boot(choice: StartChoice): Promise<void> {
  opening ??= openData(choice).then((result) => {
    if (result.ok) {
      // `opening` stays set: whatever happens in the app, the database is not opened again.
      startView.hide();
      try {
        runApp(result.store, result);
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

// Before anything else touches the page: some of the texts are replaced later.
fillPage();

const startView = createStartView((choice) => void boot(choice));

initModeSwitch(byId<HTMLFieldSetElement>('theme-switch'));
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

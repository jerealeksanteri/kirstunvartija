/** The page that is shown instead of the app when the database could not be opened. */

import { GUIDE_URL } from '../config';
import { openExternal } from '../services/platform';
import type { StartChoice, StartFailure } from '../services/startup';
import { askConfirm } from './confirm';
import { byId, el } from './dom';
import { toast } from './toast';

export interface FailureText {
  readonly title: string;
  /** One paragraph on each line. */
  readonly text: string;
  readonly actions: readonly { readonly label: string; readonly choice: StartChoice }[];
}

const TITLES: Record<StartFailure['kind'], string> = {
  failed: 'Tietokantaa ei voitu avata.',
  locked: 'Sovellus on jo auki toisessa ikkunassa.',
  newer: 'Tiedot on tallennettu uudemmalla versiolla. Päivitä sovellus.',
  migration: 'Vanhoja tietoja ei voitu siirtää. Ne ovat tallella. Yritä uudelleen.',
  missing: 'Tietokantaa ei löydy, vaikka se on ollut tällä koneella.',
};
const BACKUP =
  'Jos sinulla on varmuuskopio, sulje sovellus, kopioi tiedosto alla näkyvään paikkaan ja avaa sovellus uudelleen.';
const FRESH_CONFIRM = 'Aloitetaanko alusta? Sovellus luo uuden tyhjän tietokannan.';

export function describeFailure(f: StartFailure): FailureText {
  const missing = f.kind === 'missing';
  const lines = [
    missing && f.path ? BACKUP : '',
    f.path ? `Tiedosto: ${f.path}` : '',
    f.detail ? `Syy: ${f.detail}` : '',
  ];
  const actions: { label: string; choice: StartChoice }[] = [{ label: 'Yritä uudelleen', choice: 'normal' }];
  if (missing && f.canRestore) actions.push({ label: 'Palauta vanhat asetukset ja linkit', choice: 'restore' });
  if (missing) actions.push({ label: 'Aloita alusta', choice: 'fresh' });
  return {
    // Without old data, for example on a first launch, there is nothing to say about it.
    title: TITLES[f.kind === 'migration' && !f.oldData ? 'failed' : f.kind],
    text: lines.filter(Boolean).join('\n'),
    actions,
  };
}

/** For an error after the database was opened. No new start: another one must not run beside the open database. */
export function describeCrash(detail: string): FailureText {
  return {
    title: 'Sovellusta ei voitu käynnistää.',
    text: ['Sulje sovellus ja avaa se uudelleen.', detail ? `Syy: ${detail}` : ''].filter(Boolean).join('\n'),
    actions: [],
  };
}

/** Takes one choice at a time: it stays busy from a choice on, and is free again only when a question was refused. */
export function createChooser(deps: {
  ask(question: string): Promise<boolean>;
  setBusy(busy: boolean): void;
  onChoice(choice: StartChoice): void;
}): (choice: StartChoice) => Promise<void> {
  let busy = false;
  const setBusy = (next: boolean) => {
    busy = next;
    deps.setBusy(next);
  };
  return async (choice) => {
    if (busy) return;
    setBusy(true);
    if (choice === 'fresh' && !(await deps.ask(FRESH_CONFIRM))) setBusy(false);
    else deps.onChoice(choice);
  };
}

/** The app's own guide cannot be shown on this page. Opens it in the browser, and starts nothing in the app. */
export async function openGuide(deps: { open(url: string): Promise<void>; failed(): void }): Promise<void> {
  try {
    await deps.open(GUIDE_URL);
  } catch {
    deps.failed();
  }
}

export interface StartView {
  show(f: StartFailure): void;
  /** The app itself failed after its data was opened. */
  showCrash(detail: string): void;
  hide(): void;
}

/**
 * The buttons of the choices stay disabled from a choice until the next `show`: two starts must never run at the same
 * time. The guide's button is not one of them, so it always works.
 */
export function createStartView(onChoice: (choice: StartChoice) => void): StartView {
  const view = byId('start-view');

  function render({ title, text, actions }: FailureText): void {
    const choose = createChooser({
      ask: askConfirm,
      setBusy: (busy) => { for (const b of buttons) b.disabled = busy; },
      onChoice,
    });
    const buttons = actions.map(({ label, choice }, i) => {
      const b = el('button', { className: `btn btn--${i === 0 ? 'primary' : 'secondary'}`, text: label, attrs: { type: 'button' } });
      b.addEventListener('click', async () => {
        await choose(choice);
        // Refused: a disabled button cannot take focus back from the question.
        if (!b.disabled) b.focus();
      });
      return b;
    });
    const guide = el('button', { className: 'btn btn--secondary', text: 'Avaa käyttöohje selaimessa', attrs: { type: 'button' } });
    guide.addEventListener('click', () => void openGuide({
      open: openExternal,
      failed: () => toast('Linkkiä ei voitu avata. Kopioi se ja avaa selaimessa.', { tone: 'error' }),
    }));
    view.replaceChildren(
      el('div', { className: 'page-head' }, [el('h1', { text: title, attrs: { id: 'start-title' } })]),
      el('div', { className: 'start-text' }, text.split('\n').filter(Boolean).map((line) => el('p', { text: line }))),
      el('div', { className: 'toolbar' }, [...buttons, guide]),
      // Also as text, for the case that the browser cannot be opened from here.
      el('div', { className: 'start-text' }, [el('p', { text: `Käyttöohje: ${GUIDE_URL}` })]),
    );
    view.hidden = false;
    view.focus();
  }

  return {
    show: (f) => render(describeFailure(f)),
    showCrash: (detail) => render(describeCrash(detail)),
    hide() {
      view.hidden = true;
      view.replaceChildren();
    },
  };
}

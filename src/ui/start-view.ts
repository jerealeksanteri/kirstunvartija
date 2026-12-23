/** The page that is shown instead of the app when the database could not be opened. */

import type { StartChoice, StartFailure } from '../services/startup';
import { byId, el } from './dom';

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

export interface StartView {
  show(f: StartFailure): void;
  hide(): void;
}

/** Every button stays disabled from a choice until the next `show`: two starts must never run at the same time. */
export function createStartView(onChoice: (choice: StartChoice) => void): StartView {
  const view = byId('start-view');

  return {
    show(f) {
      const { title, text, actions } = describeFailure(f);
      const buttons = actions.map(({ label, choice }, i) => {
        const b = el('button', { className: `btn btn--${i === 0 ? 'primary' : 'secondary'}`, text: label, attrs: { type: 'button' } });
        b.addEventListener('click', () => {
          if (choice === 'fresh' && !window.confirm(FRESH_CONFIRM)) return;
          for (const other of buttons) other.disabled = true;
          onChoice(choice);
        });
        return b;
      });
      view.replaceChildren(
        el('div', { className: 'page-head' }, [el('h1', { text: title, attrs: { id: 'start-title' } })]),
        el('div', { className: 'start-text' }, text.split('\n').filter(Boolean).map((line) => el('p', { text: line }))),
        el('div', { className: 'toolbar' }, buttons),
      );
      view.hidden = false;
      view.focus();
    },
    hide() {
      view.hidden = true;
      view.replaceChildren();
    },
  };
}

import type { SaveStatus, WriteQueue } from '../services/queue';
import { texts } from '../texts';
import { byId, el, icon } from './dom';

/** The notice above every view that stays as long as the latest changes are not in the database. */
export function createSaveNotice(saves: WriteQueue, focusView: () => void): void {
  const box = byId('save-notice');
  /** The button that was pressed is gone while the writing goes on, so focus is put back afterwards. */
  let retried = false;

  function render(status: SaveStatus): void {
    if (status !== 'failed') {
      box.replaceChildren();
      if (status === 'saved' && retried) {
        retried = false;
        focusView();
      }
      return;
    }
    const retry = el('button', { className: 'btn btn--secondary btn--sm', text: texts.common.retry, attrs: { type: 'button' } });
    retry.addEventListener('click', () => {
      retried = true;
      saves.retry();
    });
    box.replaceChildren(
      icon('alert'),
      el('p', { className: 'notice__text', text: texts.common.saveFailed }),
      retry,
    );
    if (retried) {
      retried = false;
      retry.focus();
    }
  }

  saves.onStatus(render);
  render(saves.status);
}

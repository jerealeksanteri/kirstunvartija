import { buildInstructions, type InstructionContext } from '../domain/instructions';
import type { Payment } from '../domain/payment';
import { texts } from '../texts';
import { byId, setEnabled } from './dom';

export interface InstructionsView {
  render(p: Payment | null, ctx: InstructionContext): void;
  /** Plain-text version. */
  text(): string;
  /** E-mail HTML version ('' when there is no payment yet). */
  html(): string;
}

type View = 'email' | 'text';
const MIN_HEIGHT = 240;

/**
 * Owns the "Maksuohje" panel: an e-mail preview (what Gmail/Outlook will show
 * after pasting) and the plain-text version, switchable from the panel header.
 */
export function createInstructions(): InstructionsView {
  const preview = byId('instructions-preview');
  const area = byId<HTMLTextAreaElement>('instructions');
  const viewSwitch = byId<HTMLFieldSetElement>('instructions-view');
  const copyBtn = byId<HTMLButtonElement>('copy-instructions');

  let html = '';
  let view: View = 'email';

  const fit = () => {
    if (area.hidden) return;
    area.style.height = 'auto';
    area.style.height = `${Math.max(MIN_HEIGHT, area.scrollHeight + 2)}px`;
  };

  const showView = () => {
    preview.hidden = view !== 'email';
    area.hidden = view !== 'text';
    fit();
  };

  viewSwitch.addEventListener('change', (e) => {
    view = (e.target as HTMLInputElement).value as View;
    showView();
  });

  let frame = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(fit);
  });

  showView();

  return {
    render(p, ctx) {
      const out = p ? buildInstructions(p, ctx) : null;
      area.value = out?.plain ?? '';
      html = out?.html ?? '';
      // Safe: template text and every value are escaped by the template renderer, and the other text is the app's own.
      preview.innerHTML = html || `<p class="email-preview__empty">${texts.links.instructionsEmpty}</p>`;
      preview.dataset.empty = String(!p);
      setEnabled(copyBtn, p !== null);
      fit();
    },
    text: () => area.value,
    html: () => html,
  };
}

import { texts } from '../texts';
import { byId, el, icon } from './dom';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastOptions {
  tone?: ToastTone;
  /** Optional inline action, e.g. "Kumoa" (undo). */
  action?: { label: string; onClick: () => void };
  /** Milliseconds before auto-dismiss. Defaults to 3.5 s, or 6 s when there is an action. */
  duration?: number;
}

const MAX_VISIBLE = 3;

export function toast(message: string, opts: ToastOptions = {}): void {
  const region = byId('toasts');
  const tone = opts.tone ?? 'success';
  const iconName = tone === 'error' ? 'alert' : tone === 'info' ? 'info' : 'check';

  const node = el('div', { className: 'toast', dataset: { tone } }, [
    icon(iconName, 'icon toast__icon'),
    el('span', { className: 'toast__text', text: message }),
  ]);

  let timer = 0;
  const dismiss = () => {
    window.clearTimeout(timer);
    if (node.classList.contains('is-leaving')) return;
    node.classList.add('is-leaving');
    node.addEventListener('animationend', () => node.remove(), { once: true });
    // Fallback when animations are disabled
    window.setTimeout(() => node.remove(), 400);
  };

  if (opts.action) {
    const { label, onClick } = opts.action;
    const btn = el('button', { className: 'toast__action', text: label, attrs: { type: 'button' } });
    btn.addEventListener('click', () => {
      onClick();
      dismiss();
    });
    node.append(btn);
  }

  const close = el('button', { className: 'toast__close', attrs: { type: 'button', 'aria-label': texts.common.closeNotice } }, [icon('x')]);
  close.addEventListener('click', dismiss);
  node.append(close);

  region.append(node);
  while (region.children.length > MAX_VISIBLE) region.firstElementChild?.remove();

  const duration = opts.duration ?? (opts.action ? 6000 : 3500);
  const arm = () => { timer = window.setTimeout(dismiss, duration); };
  node.addEventListener('mouseenter', () => window.clearTimeout(timer));
  node.addEventListener('mouseleave', arm);
  arm();
}

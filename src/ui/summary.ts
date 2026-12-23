import { parseAmount } from '../domain/amount';
import { formatDate, formatEuro } from '../domain/format';
import type { DraftValidation, PaymentDraft } from '../domain/payment';
import { normaliseReference } from '../domain/reference';
import { qrSvg } from '../services/qr';
import { byId, setEnabled } from './dom';

export interface SummaryView {
  render(draft: PaymentDraft, v: DraftValidation): void;
}

const DASH = '—';

/** Owns the "Yhteenveto" panel: status badge, key/value list, QR code, link and action buttons. */
export function createSummary(): SummaryView {
  const status = byId('summary-status');
  const amount = byId('s-amount');
  const event = byId('s-event');
  const reference = byId('s-reference');
  const dueEl = byId('s-due');
  const number = byId('s-number');
  const lockEl = byId('s-lock');
  const qr = byId('qr');
  const link = byId('payment-link');
  const testLink = byId<HTMLAnchorElement>('test-link');
  const actions = [byId<HTMLButtonElement>('copy-link'), testLink, byId<HTMLButtonElement>('download-qr'), byId<HTMLButtonElement>('save-link')];

  let lastQrUrl = '';

  const setValue = (node: HTMLElement, value: string) => {
    node.textContent = value || DASH;
    node.dataset.empty = String(!value);
  };

  return {
    render(draft, v) {
      const p = v.payment;
      const hasErrors = Object.keys(v.errors).length > 0;

      status.textContent = hasErrors ? 'Tarkista tiedot' : p ? 'Valmis' : 'Keskeneräinen';
      status.dataset.tone = hasErrors ? 'danger' : p ? 'success' : 'neutral';

      const parsed = parseAmount(draft.amount);
      const ref = normaliseReference(draft.reference);
      setValue(amount, parsed.ok ? formatEuro(parsed.value) : '');
      setValue(event, draft.event.trim());
      setValue(reference, ref);
      setValue(dueEl, formatDate(draft.due));
      setValue(number, draft.phone.trim());
      setValue(lockEl, ref ? (draft.lock ? 'Lukittu' : 'Ei lukittu') : '');

      for (const a of actions) setEnabled(a, p !== null);
      testLink.href = p ? p.url : '#';

      if (p) {
        link.textContent = p.url;
        link.dataset.empty = 'false';
      } else {
        link.textContent = hasErrors ? 'Korjaa punaisella merkityt kentät.' : 'Valitse myyntipaikka ja maksun kohde ja syötä summa.';
        link.dataset.empty = 'true';
      }

      // Re-encode the QR only when the URL actually changed.
      const url = p?.url ?? '';
      if (url === lastQrUrl) return;
      lastQrUrl = url;
      if (!p) {
        qr.dataset.empty = 'true';
        qr.innerHTML = '<span class="qr__placeholder">QR-koodi syntyy, kun tiedot ovat valmiit.</span>';
        return;
      }
      try {
        qr.innerHTML = qrSvg(p.url);
        qr.dataset.empty = 'false';
        const svg = qr.querySelector('svg');
        svg?.setAttribute('role', 'img');
        svg?.setAttribute('aria-label', 'QR-koodi maksulinkkiin');
      } catch {
        qr.dataset.empty = 'true';
        qr.innerHTML = '<span class="qr__placeholder">QR-koodia ei voitu luoda.</span>';
      }
    },
  };
}

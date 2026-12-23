import { APP_NAME, APP_VERSION } from '../../config';
import { openExternal } from '../../services/platform';
import { language, texts, type Language } from '../../texts';
import { byId, el } from '../dom';
import { toast } from '../toast';
import finnishGuide from '../../../docs/kayttoohje.md?raw';
import englishGuide from '../../../docs/user-guide.md?raw';
import { renderHelp } from './render';

const GUIDES: Record<Language, string> = { fi: finnishGuide, en: englishGuide };

export interface HelpView {
  /** Shows the guide (rendered on first call) and scrolls to a section id, or to the top. */
  open(section: string | null): void;
}

export function createHelpView(): HelpView {
  const root = byId('help-view');
  let rendered = false;

  function render(): void {
    const { html, toc } = renderHelp(GUIDES[language]);
    byId('help-version').textContent = texts.start.version(APP_NAME, APP_VERSION);
    byId('help-content').innerHTML = html; // our own bundled Markdown, not user input

    // The # title is not in the toc; ### entries nest under the preceding ##.
    const list = byId('help-toc');
    let sub: HTMLOListElement | null = null;
    let last: HTMLLIElement | null = null;
    for (const t of toc) {
      const a = el('a', { text: t.text, attrs: { href: `#/ohje/${t.id}` } });
      if (t.level === 2 || !last) {
        last = el('li', {}, [a]);
        list.append(last);
        sub = null;
      } else {
        if (!sub) {
          sub = el('ol');
          last.append(sub);
        }
        sub.append(el('li', {}, [a]));
      }
    }
    rendered = true;
  }

  // External links must not navigate the app window away; internal #/ohje/<id> links just change the hash.
  root.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-external]');
    if (!a) return;
    e.preventDefault();
    openExternal(a.href).catch(() => toast(texts.common.linkOpenFailed, { tone: 'error' }));
  });

  return {
    open(section) {
      if (!rendered) render();
      const target = section ? document.getElementById(section) : null;
      if (target && root.contains(target)) target.scrollIntoView();
      else window.scrollTo(0, 0);
    },
  };
}

import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import './styles/index.css';

import { APP_NAME } from './config';
import { DEFAULT_ACCENT_ID, accentById } from './domain/accents';
import { formatEuro, slugify, toIsoDate } from './domain/format';
import type { InstructionContext } from './domain/instructions';
import { validateDraft, type Payment } from './domain/payment';
import { checkStart, withSaved } from './domain/saved-link';
import { newId, validateSettings, type Settings } from './domain/settings';
import type { MappingTemplate } from './domain/taxman/settings';
import { copyRich, copyText } from './services/clipboard';
import { dataUrlToBytes, isDesktop, openExternal, saveFile } from './services/platform';
import { qrPngDataUrl } from './services/qr';
import {
  isSameLink, loadSavedLinks, loadSettings, storeSavedLinks, storeSettings, type SavedLink,
} from './services/storage';
import { applyAccent, initModeSwitch } from './ui/appearance';
import { parseRoute } from './routing';
import { byId } from './ui/dom';
import { createInstructions } from './ui/instructions';
import { createPaymentForm } from './ui/payment-form';
import { createBookkeepingView } from './ui/bookkeeping/view';
import { createTaxmanView } from './ui/taxman/view';
import { createHelpView } from './ui/help/view';
import { createSavedList } from './ui/saved-list';
import { createSettingsView } from './ui/settings-view';
import { createSummary } from './ui/summary';
import { toast } from './ui/toast';

/* ---------- State ---------- */
let settings: Settings | null = loadSettings();
let current: Payment | null = null;
let saved: SavedLink[] = loadSavedLinks();

/* ---------- Views ---------- */
const menuMain = byId('menu-view');
const appMain = byId('main');
const bookkeepingMain = byId('bookkeeping-view');
const taxmanMain = byId('taxman-view');
const settingsMain = byId('settings-view');
const helpMain = byId('help-view');
const views = [menuMain, appMain, bookkeepingMain, taxmanMain, settingsMain, helpMain];
let visibleView: HTMLElement = menuMain;
const settingsLink = byId('settings-link');
const helpLink = byId('help-link');
const brandTool = byId('brand-tool');
const brandToolSep = byId('brand-tool-sep');

initModeSwitch(byId<HTMLFieldSetElement>('theme-switch'));
applyAccent(settings?.accent ?? DEFAULT_ACCENT_ID);

const form = createPaymentForm(update);
const summary = createSummary();
const instructions = createInstructions();
const savedList = createSavedList({
  onCopy: (item) => copy(item.url, 'Linkki kopioitu'),
  onOpen: openSaved,
  onDelete: deleteSaved,
});
const bookkeepingView = createBookkeepingView({ getSettings: () => settings! });
const taxmanView = createTaxmanView({
  getSettings: () => settings!,
  getLinks: () => saved,
  setLinks: (next) => {
    saved = next;
    persist();
  },
  saveTemplate,
});
const helpView = createHelpView();
const settingsView = createSettingsView({ onSave: saveSettings, onAccentPreview: applyAccent });

function instructionContext(s: Settings): InstructionContext {
  return { organisation: s.organisation, template: s.template, accent: accentById(s.accent).light };
}

/** Single render path: form → validation → every view. */
function update(): void {
  if (!settings) return;
  const draft = form.read();
  const v = validateDraft(draft);
  current = v.payment;
  form.showValidation(v);
  summary.render(draft, v);
  instructions.render(current, instructionContext(settings));
}

function applySettings(s: Settings): void {
  settings = s;
  form.setSalesPoints(s.salesPoints);
  byId('brand-org').textContent = s.organisation.name;
  byId('brand-sep').hidden = false;
  applyAccent(s.accent);
  update();
}

/* ---------- Routing: see routing.ts for the hash → view map ---------- */
type ViewId = 'menu-view' | 'main' | 'bookkeeping-view' | 'taxman-view' | 'settings-view' | 'help-view';

/** Unhides exactly one <main>. */
function showView(id: ViewId): HTMLElement {
  let shown: HTMLElement | null = null;
  for (const view of views) {
    view.hidden = view.id !== id;
    if (!view.hidden) shown = view;
  }
  visibleView = shown ?? menuMain;
  return visibleView;
}

const TOOL_NAMES = { links: 'Link Generator', bookkeeping: "Bookkeeper's Helper", taxman: 'The Taxman' } as const;

function route(): void {
  const r = parseRoute(location.hash);
  // The guide keeps Bookkeeper's Helper's and The Taxman's files and results, so you can read it mid-task and come back.
  if ((r.view !== 'bookkeeping' && r.view !== 'help') || !settings) bookkeepingView.close();
  if ((r.view !== 'taxman' && r.view !== 'help') || !settings) taxmanView.close();
  const setup = !settings;
  const tool = r.view === 'links' || r.view === 'bookkeeping' || r.view === 'taxman' ? TOOL_NAMES[r.view] : null;

  if (setup || r.view === 'settings') {
    showView('settings-view');
    settingsView.open(setup ? 'setup' : 'edit', settings, { focusTemplate: r.view === 'settings' && r.template });
  } else if (r.view === 'help') {
    showView('help-view');
  } else if (r.view === 'links') {
    showView('main');
  } else if (r.view === 'bookkeeping') {
    showView('bookkeeping-view');
    bookkeepingView.open();
  } else if (r.view === 'taxman') {
    showView('taxman-view');
    taxmanView.open();
  } else {
    showView('menu-view');
  }

  const inSettings = visibleView === settingsMain;
  settingsLink.hidden = setup;
  helpLink.hidden = setup;
  helpLink.toggleAttribute('aria-current', visibleView === helpMain);
  settingsLink.toggleAttribute('aria-current', inSettings);
  brandTool.textContent = inSettings ? '' : (tool ?? '');
  brandTool.hidden = brandToolSep.hidden = inSettings || !tool;
  if (!inSettings) {
    const inHelp = visibleView === helpMain;
    document.title = inHelp ? `Käyttöohje · ${APP_NAME}` : tool ? `${tool} · ${APP_NAME}` : APP_NAME;
    if (settings) applyAccent(settings.accent); // drop any unsaved colour preview
  }
  window.scrollTo(0, 0);
  if (visibleView === helpMain) helpView.open(r.view === 'help' ? r.section : null);
}

function saveTemplate(t: MappingTemplate): void {
  if (!settings) return;
  const templates = [...settings.taxman.mappingTemplates.filter((x) => x.name !== t.name), t];
  const { settings: next } = validateSettings({ ...settings, taxman: { ...settings.taxman, mappingTemplates: templates } });
  if (!next) {
    toast('Pohjaa ei voitu tallentaa.', { tone: 'error' });
    return;
  }
  storeSettings(next);
  applySettings(next);
  toast('Pohja tallennettu.');
}

function saveSettings(s: Settings): void {
  const firstRun = !settings;
  storeSettings(s);
  applySettings(s);
  toast(firstRun ? 'Valmista! Voit nyt luoda maksulinkkejä.' : 'Asetukset tallennettu');
  if (location.hash === '#/') route();
  else location.hash = '#/';
}

/* ---------- Actions ---------- */
async function copy(text: string, successMessage: string): Promise<void> {
  const ok = await copyText(text);
  if (ok) toast(successMessage);
  else toast('Selain esti kopioinnin. Valitse teksti ja kopioi käsin.', { tone: 'error' });
}

function persist(highlightIndex?: number): void {
  storeSavedLinks(saved);
  savedList.render(saved, highlightIndex);
}

function saveCurrent(): void {
  if (!current) return;
  const payment = current;
  const start = form.readStart();
  const startError = checkStart(start, payment.due);
  form.showStartError(startError ?? '');
  if (startError) return;
  const existing = saved.some((s) => isSameLink(s, payment));
  saved = withSaved(saved, payment, start, Date.now(), toIsoDate(new Date()), newId);
  persist(0);
  toast(existing ? 'Linkki oli jo tallennettu – siirretty listan kärkeen' : 'Linkki tallennettu');
}

function openSaved(item: SavedLink): void {
  form.load(item);
  update();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  form.focusAmount();
  toast(`Avattu: ${item.event || formatEuro(item.amount)}`, { tone: 'info' });
}

function deleteSaved(index: number): void {
  const [removed] = saved.splice(index, 1);
  if (!removed) return;
  persist();
  toast(`Poistettu: ${removed.event || formatEuro(removed.amount)}`, {
    tone: 'info',
    action: {
      label: 'Kumoa',
      onClick: () => {
        saved.splice(Math.min(index, saved.length), 0, removed);
        persist(index);
      },
    },
  });
}

async function downloadQr(): Promise<void> {
  if (!current) return;
  try {
    const amount = String(current.amount).replace('.', '_');
    const saved = await saveFile(dataUrlToBytes(qrPngDataUrl(current.url)), {
      fileName: `qr-${slugify(current.event)}-${amount}e.png`,
      filter: { name: 'PNG-kuva', extensions: ['png'] },
    });
    if (saved) toast(isDesktop ? 'QR-koodi tallennettu' : 'QR-koodi ladattu');
  } catch {
    toast('QR-koodia ei voitu tallentaa.', { tone: 'error' });
  }
}

/* ---------- Wiring ---------- */
byId('copy-link').addEventListener('click', () => current && copy(current.url, 'Linkki kopioitu'));
byId('download-qr').addEventListener('click', downloadQr);
byId('save-link').addEventListener('click', saveCurrent);
byId('copy-instructions').addEventListener('click', async () => {
  const html = instructions.html();
  if (!html) return;
  const ok = await copyRich(html, instructions.text());
  if (ok) toast('Maksuohje kopioitu – liitä se sähköpostiin');
  else toast('Selain esti kopioinnin. Valitse teksti ja kopioi käsin.', { tone: 'error' });
});
async function openLink(url: string): Promise<void> {
  try {
    await openExternal(url);
  } catch {
    toast('Linkkiä ei voitu avata. Kopioi se ja avaa selaimessa.', { tone: 'error' });
  }
}

byId('test-link').addEventListener('click', (e) => {
  e.preventDefault();
  if (current) void openLink(current.url);
});

// Links inside the e-mail previews (the MobilePay button, {linkki}) would otherwise
// navigate the whole app window away; open them in the browser instead.
for (const id of ['instructions-preview', 'tpl-preview']) {
  byId(id).addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!a) return;
    e.preventDefault();
    void openLink(a.href);
  });
}
byId('reset-form').addEventListener('click', () => {
  form.reset();
  update();
});

// The skip link must not change the hash (that would switch views); focus the visible page instead.
document.querySelector('.skip-link')?.addEventListener('click', (e) => {
  e.preventDefault();
  visibleView.focus();
});

// A file dropped anywhere but the bookkeeping drop zone must not make the webview open it in place of the app.
for (const type of ['dragover', 'drop'] as const) {
  document.addEventListener(type, (e) => {
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
  });
}

window.addEventListener('hashchange', route);

if (settings) applySettings(settings);
savedList.render(saved);
route();

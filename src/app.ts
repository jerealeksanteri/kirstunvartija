/** The app itself, once its data is open: the views, routing, and the wiring of Maksulinkit. */
import { APP_NAME } from './config';
import { accentById } from './domain/accents';
import { formatEuro, slugify } from './domain/format';
import type { InstructionContext } from './domain/instructions';
import { migrationNotice, type MigrationReport } from './domain/legacy/migrate';
import { deleteLink, linkRows, restoreLink, saveLink, type LinkRow } from './domain/links';
import { validateDraft, type Payment } from './domain/payment';
import { newId, validateSettings, type Settings } from './domain/settings';
import type { MappingTemplate } from './domain/taxman/settings';
import { importMessage, mergeCatalogue } from './domain/transfer';
import { copyRich, copyText } from './services/clipboard';
import { dataUrlToBytes, isDesktop, openExternal, saveFile } from './services/platform';
import { qrPngDataUrl } from './services/qr';
import type { AppStore } from './services/store';
import { applyAccent } from './ui/appearance';
import { parseRoute } from './routing';
import { byId, el } from './ui/dom';
import { createEventDialog } from './ui/event-dialog';
import { inlineHasUnsaved } from './ui/inline';
import { createInstructions } from './ui/instructions';
import type { Unsaved } from './ui/language-switch';
import { createPaymentForm } from './ui/payment-form';
import { createBookkeepingView } from './ui/bookkeeping/view';
import { openCount } from './ui/debts/rows';
import { createDebtsView } from './ui/debts/view';
import { createTaxmanView } from './ui/taxman/view';
import { createHelpView } from './ui/help/view';
import { createReferencesView } from './ui/references/view';
import { createSaveNotice } from './ui/save-notice';
import { createSavedList } from './ui/saved-list';
import { createSettingsView, type ImportedCatalogue } from './ui/settings-view';
import { createSummary } from './ui/summary';
import { toast } from './ui/toast';
import { texts } from './texts';

type ViewId = 'menu-view' | 'main' | 'references-view' | 'bookkeeping-view' | 'taxman-view' | 'debts-view' | 'settings-view' | 'help-view';

/** What the page forgets when it is loaded again. */
export interface RunningApp {
  unsaved(): Unsaved;
}

/** Runs once. `start.reportShown` is called when the treasurer has acknowledged the report of the move. */
export function runApp(store: AppStore, start: { report: MigrationReport | null; reportShown(): void }): RunningApp {
  /* ---------- State ---------- */
  const settings = () => store.data.settings;
  let current: Payment | null = null;
  /** Id of the saved link whose row flashes in the next render of the list. */
  let flash: string | null = null;

  /* ---------- Views ---------- */
  const menuMain = byId('menu-view');
  const appMain = byId('main');
  const referencesMain = byId('references-view');
  const bookkeepingMain = byId('bookkeeping-view');
  const taxmanMain = byId('taxman-view');
  const debtsMain = byId('debts-view');
  const settingsMain = byId('settings-view');
  const helpMain = byId('help-view');
  const views = [menuMain, appMain, referencesMain, bookkeepingMain, taxmanMain, debtsMain, settingsMain, helpMain];
  let visibleView: HTMLElement = menuMain;
  const settingsLink = byId('settings-link');
  const helpLink = byId('help-link');
  const brandTool = byId('brand-tool');
  const brandToolSep = byId('brand-tool-sep');

  const eventDialog = createEventDialog(store);
  const form = createPaymentForm({
    onChange: update,
    onNewEvent: () => eventDialog.open({
      onSaved: (eventId) => {
        form.selectTarget({ kind: 'event', eventId });
        update();
      },
    }),
  });
  const summary = createSummary();
  const instructions = createInstructions();
  const savedList = createSavedList({
    onCopy: ({ link }) => copy(link.url, texts.links.linkCopied),
    onOpen: openSaved,
    onDelete: deleteSaved,
  });
  const referencesView = createReferencesView(store, { dialog: eventDialog, onMakeLink: makeLink });
  const bookkeepingView = createBookkeepingView({ getSettings: () => settings()! });
  const taxmanView = createTaxmanView({ store, saveTemplate });
  const debtsView = createDebtsView({ store, hasTaxmanFiles: taxmanView.hasFiles, registrantOf: taxmanView.registrantOf });
  const helpView = createHelpView();
  const settingsView = createSettingsView({ onSave: saveSettings, getData: () => store.data, onAccentPreview: applyAccent });

  function instructionContext(s: Settings): InstructionContext {
    return { organisation: s.organisation, template: s.template, accent: accentById(s.accent).light };
  }

  /** Single render path: form → validation → every view. */
  function update(): void {
    const s = settings();
    if (!s) return;
    const draft = form.read();
    const checked = validateDraft(draft);
    // Without a target there is no link yet, whatever else is filled in.
    const v = form.target() ? checked : { ...checked, payment: null };
    current = v.payment;
    form.showValidation(v);
    summary.render(draft, v);
    instructions.render(current, instructionContext(s));
  }

  function applySettings(s: Settings): void {
    form.setSalesPoints(s.salesPoints);
    byId('brand-org').textContent = s.organisation.name;
    byId('brand-sep').hidden = false;
    applyAccent(s.accent);
    update();
  }

  /** Whatever has changed in the data: the target list, the saved links and the payment made from them. */
  function renderData(): void {
    form.setCatalogue(store.data);
    savedList.render(linkRows(store.data), flash);
    flash = null;
    byId('menu-debts').textContent = openCount(store.data.debts.length);
    update();
  }

  /* ---------- Routing: see routing.ts for the hash → view map ---------- */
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

  function route(): void {
    const s = settings();
    const r = parseRoute(location.hash);
    // The guide keeps Kirjanpito's and Maksuvalvonta's files and results, so you can read it mid-task and come back.
    if ((r.view !== 'bookkeeping' && r.view !== 'help') || !s) bookkeepingView.close();
    // So does Perintä with Maksuvalvonta's: the cases are looked at in the middle of a check.
    if ((r.view !== 'taxman' && r.view !== 'debts' && r.view !== 'help') || !s) taxmanView.close();
    if (r.view !== 'debts' || !s) debtsView.close();
    const setup = !s;
    const tool = r.view === 'menu' || r.view === 'settings' || r.view === 'help' ? null : texts.common.tools[r.view];

    if (setup || r.view === 'settings') {
      showView('settings-view');
      settingsView.open(setup ? 'setup' : 'edit', s, { focusTemplate: r.view === 'settings' && r.template });
    } else if (r.view === 'help') {
      showView('help-view');
    } else if (r.view === 'links') {
      showView('main');
    } else if (r.view === 'references') {
      showView('references-view');
      referencesView.open();
    } else if (r.view === 'bookkeeping') {
      showView('bookkeeping-view');
      bookkeepingView.open();
    } else if (r.view === 'taxman') {
      showView('taxman-view');
      taxmanView.open();
    } else if (r.view === 'debts') {
      showView('debts-view');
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
      document.title = inHelp ? `${texts.start.guideTitle} · ${APP_NAME}` : tool ? `${tool} · ${APP_NAME}` : APP_NAME;
      if (s) applyAccent(s.accent); // drop any unsaved colour preview
    }
    window.scrollTo(0, 0);
    // These two scroll to a place of their own.
    if (visibleView === debtsMain) debtsView.open(r.view === 'debts' ? r.debt : null);
    if (visibleView === helpMain) helpView.open(r.view === 'help' ? r.section : null);
  }

  /* ---------- Settings ---------- */
  function saveTemplate(t: MappingTemplate): void {
    const s = settings();
    if (!s) return;
    const templates = [...s.taxman.mappingTemplates.filter((x) => x.name !== t.name), t];
    const { settings: next } = validateSettings({ ...s, taxman: { ...s.taxman, mappingTemplates: templates } });
    if (!next) {
      toast(texts.settings.mappingTemplate.saveFailed, { tone: 'error' });
      return;
    }
    store.update({ ...store.data, settings: next });
    applySettings(next);
    toast(texts.settings.mappingTemplate.saved);
  }

  function saveSettings(s: Settings, imported: ImportedCatalogue | null): void {
    const firstRun = !settings();
    // Merged now, because the data may have changed after the file was read.
    const merged = imported && mergeCatalogue(store.data, imported.catalogue);
    store.update({ ...(merged?.data ?? store.data), settings: s });
    applySettings(s);
    toast(firstRun ? texts.settings.setup.saved : texts.settings.saved);
    if (imported && merged) {
      toast(importMessage(merged.report, imported.invalid), { tone: imported.invalid > 0 ? 'info' : 'success', duration: 10000 });
    }
    if (location.hash === '#/') route();
    else location.hash = '#/';
  }

  /* ---------- Actions ---------- */
  async function copy(text: string, successMessage: string): Promise<void> {
    const ok = await copyText(text);
    if (ok) toast(successMessage);
    else toast(texts.common.copyBlocked, { tone: 'error' });
  }

  function saveCurrent(): void {
    const target = form.target();
    if (!current || !target) return;
    const saved = saveLink(store.data, target, current, Date.now(), newId);
    if (!saved.ok) {
      form.showTargetError(saved.error);
      return;
    }
    // The saved link is the first one.
    flash = saved.data.links[0]!.id;
    store.update(saved.data);
    form.saved();
    toast(saved.existed ? texts.links.linkExisted : texts.links.linkSaved);
  }

  const rowName = ({ name, link }: LinkRow) => name || formatEuro(link.amountCents / 100);

  function openSaved(row: LinkRow): void {
    form.load(row.link);
    update();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    form.focusAmount();
    toast(texts.links.opened(rowName(row)), { tone: 'info' });
  }

  /** From Vakioviitteet: only the target of the form changes. */
  function makeLink(eventId: string): void {
    form.selectTarget({ kind: 'event', eventId });
    update();
    // Added after `route`, so the form is visible by then.
    window.addEventListener('hashchange', () => form.focusAmount(), { once: true });
    location.hash = '#/linkit';
  }

  function deleteSaved(row: LinkRow): void {
    const { link } = row;
    store.update(deleteLink(store.data, link.id));
    toast(texts.links.deleted(rowName(row)), {
      tone: 'info',
      action: {
        label: texts.common.undo,
        onClick: () => {
          const restored = restoreLink(store.data, link);
          if (!restored) {
            toast(texts.links.cannotRestore, { tone: 'error' });
            return;
          }
          flash = link.id;
          store.update(restored);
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
        filter: { name: texts.links.png, extensions: ['png'] },
      });
      if (saved) toast(isDesktop ? texts.links.qrSaved : texts.links.qrDownloaded);
    } catch {
      toast(texts.links.qrSaveFailed, { tone: 'error' });
    }
  }

  async function openLink(url: string): Promise<void> {
    try {
      await openExternal(url);
    } catch {
      toast(texts.common.linkOpenFailed, { tone: 'error' });
    }
  }

  /** What was moved from the old version, until it is acknowledged: the rows left out are told nowhere else. */
  function showMigrationNotice(report: MigrationReport): void {
    const box = byId('migration-notice');
    const ok = el('button', { className: 'btn btn--secondary btn--sm', text: texts.start.moved.ok, attrs: { type: 'button' } });
    ok.addEventListener('click', () => {
      box.replaceChildren();
      visibleView.focus();
      start.reportShown();
    });
    box.replaceChildren(el('p', { className: 'notice__text', text: migrationNotice(report) }), ok);
  }

  /* ---------- Wiring ---------- */
  byId('copy-link').addEventListener('click', () => current && copy(current.url, texts.links.linkCopied));
  byId('download-qr').addEventListener('click', downloadQr);
  byId('save-link').addEventListener('click', saveCurrent);
  byId('copy-instructions').addEventListener('click', async () => {
    const html = instructions.html();
    if (!html) return;
    const ok = await copyRich(html, instructions.text());
    if (ok) toast(texts.links.instructionsCopied);
    else toast(texts.common.copyBlocked, { tone: 'error' });
  });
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

  store.onChange(renderData);
  createSaveNotice(store.saves, () => visibleView.focus());

  const stored = settings();
  if (stored) applySettings(stored);
  renderData();
  route();
  if (start.report) showMigrationNotice(start.report);
  // Last, so that after an error above no link can bring up a half-made view.
  window.addEventListener('hashchange', route);

  return {
    unsaved: () => ({
      files: bookkeepingView.hasFiles() || taxmanView.hasFiles(),
      form: form.hasUnsaved() || settingsView.hasUnsaved() || inlineHasUnsaved(),
    }),
  };
}

import { APP_NAME } from '../config';
import { ACCENTS, DEFAULT_ACCENT_ID, accentById, accentName } from '../domain/accents';
import { slugify, toIsoDate } from '../domain/format';
import { DEFAULT_COLLECTION, DEFAULT_REMINDER, defaultTaxman, effectiveSalesPoint, salesPointNotice, type MappingTemplate, type TaxmanSettings } from '../domain/taxman/settings';
import { DEFAULT_BOOKKEEPING, type BookkeepingSettings, type MpColumns, type MpTypes, type OpColumns } from '../domain/bookkeeping/settings';
import type { AppData } from '../domain/data';
import { formatIban } from '../domain/iban';
import { buildInstructions } from '../domain/instructions';
import { buildPaymentUrl, isValidPhone, type Payment } from '../domain/payment';
import {
  emptySettings, newId, parseSettings, toSettingsFile, validateSettings,
  type SalesPoint, type Settings, type SettingsDraft, type SettingsErrors,
} from '../domain/settings';
import { DEFAULT_TEMPLATE, MESSAGE_KEYS, findTemplateIssues, placeholderChips } from '../domain/template';
import { isNewerFile, parseCatalogue } from '../domain/transfer';
import { pickTextFile } from '../services/files';
import { saveFile } from '../services/platform';
import { exportNote } from './debts/rows';
import { texts } from '../texts';
import { byId, el, icon } from './dom';
import { toast } from './toast';
import { createWatch, settingsState } from './unsaved';

export type SettingsMode = 'setup' | 'edit';

/** What an imported file has besides the settings. */
export type ImportedCatalogue = NonNullable<ReturnType<typeof parseCatalogue>>;

export interface SettingsViewOptions {
  /** `imported` is null when no file was imported, or it had only settings. */
  onSave(settings: Settings, imported: ImportedCatalogue | null): void;
  /** The saved data: the export takes the catalogue and tells what it leaves out. */
  getData(): AppData;
  /** Called while picking a colour, so the whole app previews it before saving. */
  onAccentPreview(accentId: string): void;
}

export interface SettingsView {
  open(mode: SettingsMode, current: Settings | null, opts?: { focusTemplate?: boolean }): void;
  /** Whether the page is shown with changes, or with a file read, that are not saved. Leaving the page forgets them. */
  hasUnsaved(): boolean;
}

/** Owns the settings page, which doubles as the first-launch setup. */
export function createSettingsView(opts: SettingsViewOptions): SettingsView {
  const words = texts.settings;
  const view = byId('settings-view');
  const form = byId<HTMLFormElement>('settings-form');
  const title = byId('settings-title');
  const intro = byId('settings-intro');
  const back = byId('settings-back');
  const cancel = byId('settings-cancel');
  const save = byId<HTMLButtonElement>('settings-save');
  const callout = byId('import-callout');
  const orgName = byId<HTMLInputElement>('org-name');
  const orgIban = byId<HTMLInputElement>('org-iban');
  const orgBic = byId<HTMLInputElement>('org-bic');
  const spList = byId('sp-list');
  const accentPicker = byId<HTMLFieldSetElement>('accent-picker');
  const templatePanel = byId<HTMLDetailsElement>('template-panel');
  const tplInput = byId<HTMLTextAreaElement>('tpl-input');
  const tplIssues = byId('tpl-issues');
  const tplPreview = byId('tpl-preview');
  const bkPanel = byId<HTMLDetailsElement>('bookkeeping-panel');
  const bkPayerNames = byId<HTMLTextAreaElement>('bk-payer-names');
  const bkExplanation = byId<HTMLInputElement>('bk-explanation');
  const bkPattern = byId<HTMLInputElement>('bk-pattern');
  const bkSpaces = byId<HTMLInputElement>('bk-ignore-spaces');
  const bkZeros = byId<HTMLInputElement>('bk-ignore-zeros');

  const txPanel = byId<HTMLDetailsElement>('taxman-panel');
  const txSalesPoint = byId<HTMLSelectElement>('tx-sales-point');
  const txNotice = byId('tx-sp-notice');
  const txNoticeText = byId('tx-sp-notice-text');
  const txCustomer = byId<HTMLInputElement>('tx-customer-name');
  const txPaymentId = byId<HTMLInputElement>('tx-payment-id');
  const txReminder = byId<HTMLTextAreaElement>('tx-reminder');
  const txCollection = byId<HTMLTextAreaElement>('tx-collection');
  const txMtList = byId('tx-mt-list');
  const txMtEmpty = byId('tx-mt-empty');

  orgName.dataset.field = 'name';
  orgIban.dataset.field = 'iban';
  orgBic.dataset.field = 'bic';
  byId('err-name').dataset.error = 'name';
  byId('err-iban').dataset.error = 'iban';
  byId('err-bic').dataset.error = 'bic';

  /* ---------------------------------------------------- Sales-point rows */

  const spEmpty = el('p', { className: 'sp-empty', text: words.salesPoints.empty });
  spList.after(spEmpty);
  const syncEmpty = () => { spEmpty.hidden = spList.children.length > 0; };

  function spRow(sp: SalesPoint): HTMLElement {
    const labelKey = `sp:${sp.id}:label`;
    const numberKey = `sp:${sp.id}:number`;
    const label = el('input', {
      className: 'input',
      attrs: { id: `sp-label-${sp.id}`, type: 'text', placeholder: words.salesPoints.namePlaceholder, autocomplete: 'off' },
      dataset: { field: labelKey, role: 'label' },
    });
    label.value = sp.label;
    const number = el('input', {
      className: 'input input--num',
      attrs: { id: `sp-number-${sp.id}`, type: 'text', inputmode: 'numeric', maxlength: '6', placeholder: '12345', autocomplete: 'off' },
      dataset: { field: numberKey, role: 'number' },
    });
    number.value = sp.number;
    const remove = el('button', {
      className: 'btn btn--ghost btn--icon btn--danger sp-row__remove',
      attrs: { type: 'button', 'aria-label': words.salesPoints.remove, title: texts.common.remove },
    }, [icon('trash')]);
    const row = el('div', { className: 'sp-row', dataset: { id: sp.id } }, [
      el('div', { className: 'field' }, [
        el('label', { className: 'field__label', text: words.salesPoints.name, attrs: { for: label.id } }),
        label,
        el('p', { className: 'field__msg field__msg--error', dataset: { error: labelKey } }),
      ]),
      el('div', { className: 'field' }, [
        el('label', { className: 'field__label', text: words.salesPoints.number, attrs: { for: number.id } }),
        number,
        el('p', { className: 'field__msg field__msg--error', dataset: { error: numberKey } }),
      ]),
      remove,
    ]);
    remove.addEventListener('click', () => {
      const next = (row.nextElementSibling ?? row.previousElementSibling)?.querySelector<HTMLInputElement>('input');
      row.remove();
      syncEmpty();
      (next ?? byId('sp-add')).focus();
      renderPreview();
      refreshSalesPoints();
    });
    return row;
  }

  function setSalesPoints(points: readonly SalesPoint[]): void {
    spList.replaceChildren(...points.map(spRow));
    syncEmpty();
  }

  byId('sp-add').addEventListener('click', () => {
    const row = spRow({ id: newId(), label: '', number: '' });
    spList.append(row);
    syncEmpty();
    row.querySelector('input')?.focus();
  });

  /* ------------------------------------------------------ Accent picker */

  accentPicker.append(
    ...ACCENTS.map((a) => {
      const input = el('input', { attrs: { type: 'radio', name: 'accent', value: a.id } });
      const dot = el('span', { className: 'swatch__dot', attrs: { 'aria-hidden': 'true' } });
      dot.style.setProperty('--sw-l', a.light);
      dot.style.setProperty('--sw-d', a.dark);
      return el('label', { className: 'swatch' }, [input, dot, el('span', { text: accentName(a.id) })]);
    }),
  );
  const selectedAccent = () =>
    accentPicker.querySelector<HTMLInputElement>('input:checked')?.value ?? DEFAULT_ACCENT_ID;
  const setAccent = (id: string) => {
    const input = accentPicker.querySelector<HTMLInputElement>(`input[value="${accentById(id).id}"]`);
    if (input) input.checked = true;
  };
  accentPicker.addEventListener('change', () => {
    opts.onAccentPreview(selectedAccent());
    renderPreview();
  });

  /* ---------------------------------------------------- Template editor */

  const chips = byId('tpl-chips');
  for (const c of placeholderChips()) {
    const chip = el('button', { className: 'chip', text: c.label, attrs: { type: 'button', title: words.template.addField(c.insert) } });
    chip.addEventListener('click', () => {
      tplInput.focus();
      tplInput.setRangeText(c.insert, tplInput.selectionStart, tplInput.selectionEnd, 'end');
      renderPreview();
    });
    chips.append(chip);
  }

  byId('tpl-reset').addEventListener('click', () => {
    tplInput.value = DEFAULT_TEMPLATE;
    renderPreview();
    toast(words.template.restored, { tone: 'info' });
  });

  let frame = 0;
  const schedulePreview = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(renderPreview);
  };
  tplInput.addEventListener('input', schedulePreview);
  form.addEventListener('input', (e) => {
    if (e.target !== tplInput) schedulePreview();
    if (spList.contains(e.target as Node)) refreshSalesPoints();
  });

  /** Renders the template with an example payment and the organisation as typed so far. */
  function renderPreview(): void {
    if (!templatePanel.open) return;
    const d = readDraft();
    const number = d.salesPoints.find((sp) => isValidPhone(sp.number.trim()))?.number.trim() ?? '12345';
    const due = new Date();
    due.setDate(due.getDate() + 14);
    const sample: Payment = {
      url: buildPaymentUrl({ phone: number, amount: 15, reference: '1834', lock: true }),
      phone: number,
      amount: 15,
      reference: '1834',
      event: words.template.exampleEvent,
      due: toIsoDate(due),
      lock: true,
    };
    const { html } = buildInstructions(sample, {
      organisation: {
        name: d.organisation.name.trim() || words.template.exampleOrganisation,
        iban: d.organisation.iban.trim() ? formatIban(d.organisation.iban) : 'FI21 1234 5600 0007 85',
        bic: d.organisation.bic.trim().toUpperCase(),
      },
      template: tplInput.value,
      accent: accentById(selectedAccent()).light,
    });
    tplPreview.innerHTML = html; // escaped by the template renderer
    tplIssues.replaceChildren(...findTemplateIssues(tplInput.value).map((t) => el('li', { text: t })));
  }
  templatePanel.addEventListener('toggle', renderPreview);

  /* ------------------------------------------------ Bookkeeping fields */

  /** One labelled text input per key of `names`; the value is the name as it appears in the file. */
  function nameFields<T extends object>(
    host: HTMLElement,
    prefix: string,
    names: T,
    labels: Readonly<Record<keyof T, string>>,
  ): Map<string, HTMLInputElement> {
    const inputs = new Map<string, HTMLInputElement>();
    for (const key of Object.keys(names) as (keyof T & string)[]) {
      const errKey = `bk:${prefix}:${key}`;
      const input = el('input', {
        className: 'input',
        attrs: { id: `bk-${prefix}-${key}`, type: 'text', autocomplete: 'off' },
        dataset: { field: errKey },
      });
      inputs.set(key, input);
      host.append(el('div', { className: 'field' }, [
        el('label', { className: 'field__label', text: labels[key], attrs: { for: input.id } }),
        input,
        el('p', { className: 'field__msg field__msg--error', dataset: { error: errKey } }),
      ]));
    }
    return inputs;
  }
  const typeInputs = nameFields(byId('bk-types'), 'type', DEFAULT_BOOKKEEPING.types, words.types);
  const opInputs = nameFields(byId('bk-op'), 'op', DEFAULT_BOOKKEEPING.opColumns, words.opColumns);
  const mpInputs = nameFields(byId('bk-mp'), 'mp', DEFAULT_BOOKKEEPING.mpColumns, words.mpColumns);

  const readNames = <T extends object>(inputs: Map<string, HTMLInputElement>): T =>
    Object.fromEntries([...inputs].map(([k, input]) => [k, input.value])) as T;
  const fillNames = (inputs: Map<string, HTMLInputElement>, values: object) => {
    for (const [k, input] of inputs) input.value = (values as Record<string, string>)[k] ?? '';
  };

  function readBookkeeping(): BookkeepingSettings {
    return {
      payerNames: bkPayerNames.value.split('\n'),
      statementExplanation: bkExplanation.value,
      referencePattern: bkPattern.value,
      refIgnoreSpaces: bkSpaces.checked,
      refIgnoreLeadingZeros: bkZeros.checked,
      types: readNames<MpTypes>(typeInputs),
      opColumns: readNames<OpColumns>(opInputs),
      mpColumns: readNames<MpColumns>(mpInputs),
    };
  }

  function fillBookkeeping(b: BookkeepingSettings): void {
    bkPayerNames.value = b.payerNames.join('\n');
    bkExplanation.value = b.statementExplanation;
    bkPattern.value = b.referencePattern;
    bkSpaces.checked = b.refIgnoreSpaces;
    bkZeros.checked = b.refIgnoreLeadingZeros;
    fillNames(typeInputs, b.types);
    fillNames(opInputs, b.opColumns);
    fillNames(mpInputs, b.mpColumns);
  }

  byId('bk-reset').addEventListener('click', () => {
    fillBookkeeping(DEFAULT_BOOKKEEPING);
    showErrors({});
    toast(words.defaultsRestored, { tone: 'info' });
  });

  /* ------------------------------------------------------ Maksuvalvonta */

  let mappingTemplates: readonly MappingTemplate[] = [];
  /** The chosen value (stored, or picked in the select); the select shows its effective value. */
  let storedSalesPoint = '';

  function draftSalesPoints(): SalesPoint[] {
    return [...spList.querySelectorAll<HTMLElement>('.sp-row')]
      .map((row) => ({
        id: row.dataset.id ?? '',
        label: (row.querySelector<HTMLInputElement>('[data-role="label"]')?.value ?? '').trim(),
        // All whitespace goes, as in validateSettings, so "12 345" is the stored 12345.
        number: (row.querySelector<HTMLInputElement>('[data-role="number"]')?.value ?? '').replace(/\s/g, ''),
      }))
      .filter((p) => p.number !== '');
  }

  /** Rebuilds the select from the sales point rows and re-evaluates the notice. */
  function refreshSalesPoints(): void {
    const points = draftSalesPoints();
    const current = storedSalesPoint;
    const tx = { ...defaultTaxman(points), salesPoint: current };
    const eff = effectiveSalesPoint(tx, points).value;
    txSalesPoint.replaceChildren(...points.map((p) => el('option', { text: p.label ? `${p.label} (${p.number})` : p.number, attrs: { value: p.number } })));
    txSalesPoint.value = eff;
    txSalesPoint.disabled = points.length === 0;
    const notice = salesPointNotice(tx, points);
    txNotice.hidden = notice === null;
    txNoticeText.textContent = notice ?? '';
  }

  txSalesPoint.addEventListener('change', () => { storedSalesPoint = txSalesPoint.value; refreshSalesPoints(); });

  function txChips(host: HTMLElement, input: HTMLTextAreaElement): void {
    for (const key of ['tapahtuma', 'summa', 'erapaiva', 'viite', 'nimi', 'linkki', 'saaja', 'tilinumero', 'bic']) {
      const insert = `{${key}}`;
      const chip = el('button', { className: 'chip', text: insert, attrs: { type: 'button', title: words.template.addField(insert) } });
      chip.addEventListener('click', () => {
        input.focus();
        input.setRangeText(insert, input.selectionStart, input.selectionEnd, 'end');
        renderTxIssues();
      });
      host.append(chip);
    }
  }
  txChips(byId('tx-reminder-chips'), txReminder);
  txChips(byId('tx-collection-chips'), txCollection);

  function renderTxIssues(): void {
    byId('tx-reminder-issues').replaceChildren(...findTemplateIssues(txReminder.value, MESSAGE_KEYS, false).map((t) => el('li', { text: t })));
    byId('tx-collection-issues').replaceChildren(...findTemplateIssues(txCollection.value, MESSAGE_KEYS, false).map((t) => el('li', { text: t })));
  }
  txReminder.addEventListener('input', renderTxIssues);
  txCollection.addEventListener('input', renderTxIssues);

  function renderMappingTemplates(): void {
    txMtEmpty.hidden = mappingTemplates.length > 0;
    txMtList.replaceChildren(...mappingTemplates.map((t) => {
      const remove = el('button', {
        className: 'btn btn--ghost btn--sm btn--danger',
        text: texts.common.remove,
        attrs: { type: 'button', 'aria-label': words.mappingTemplate.remove(t.name) },
      });
      remove.addEventListener('click', () => {
        const list = [...txMtList.querySelectorAll('li')];
        const i = list.findIndex((li) => li.contains(remove));
        mappingTemplates = mappingTemplates.filter((_, k) => k !== i);
        renderMappingTemplates();
        (txMtList.querySelectorAll<HTMLButtonElement>('button')[Math.min(i, mappingTemplates.length - 1)] ?? byId('tx-reset')).focus();
      });
      return el('li', {}, [el('span', { className: 'tx-mt-list__name', text: t.name }), remove]);
    }));
  }

  function readTaxman(): TaxmanSettings {
    const points = draftSalesPoints();
    const base = { ...defaultTaxman(points), salesPoint: storedSalesPoint };
    return {
      salesPoint: effectiveSalesPoint(base, points).value,
      customerNameColumn: txCustomer.value,
      paymentIdColumn: txPaymentId.value,
      reminderTemplate: txReminder.value,
      collectionTemplate: txCollection.value,
      mappingTemplates,
    };
  }

  function fillTaxman(t: TaxmanSettings): void {
    storedSalesPoint = t.salesPoint;
    mappingTemplates = t.mappingTemplates;
    txCustomer.value = t.customerNameColumn;
    txPaymentId.value = t.paymentIdColumn;
    txReminder.value = t.reminderTemplate ?? DEFAULT_REMINDER;
    txCollection.value = t.collectionTemplate ?? DEFAULT_COLLECTION;
    txSalesPoint.replaceChildren();
    refreshSalesPoints();
    renderMappingTemplates();
    renderTxIssues();
  }

  byId('tx-reset').addEventListener('click', () => {
    fillTaxman({ ...defaultTaxman(draftSalesPoints()), mappingTemplates });
    showErrors({});
    toast(words.defaultsRestored, { tone: 'info' });
  });

  /* -------------------------------------------------------- Read / fill */


  function readDraft(): SettingsDraft {
    return {
      organisation: { name: orgName.value, iban: orgIban.value, bic: orgBic.value },
      salesPoints: [...spList.querySelectorAll<HTMLElement>('.sp-row')].map((row) => ({
        id: row.dataset.id ?? newId(),
        label: row.querySelector<HTMLInputElement>('[data-role="label"]')?.value ?? '',
        number: row.querySelector<HTMLInputElement>('[data-role="number"]')?.value ?? '',
      })),
      accent: selectedAccent(),
      template: tplInput.value,
      bookkeeping: readBookkeeping(),
      taxman: readTaxman(),
    };
  }

  function fill(d: SettingsDraft): void {
    fillBookkeeping(d.bookkeeping);
    orgName.value = d.organisation.name;
    orgIban.value = d.organisation.iban;
    orgBic.value = d.organisation.bic;
    setSalesPoints(d.salesPoints);
    fillTaxman(d.taxman);
    setAccent(d.accent);
    tplInput.value = d.template ?? DEFAULT_TEMPLATE;
    showErrors({});
    opts.onAccentPreview(selectedAccent());
    renderPreview();
  }

  function showErrors(errors: SettingsErrors): void {
    for (const msg of form.querySelectorAll<HTMLElement>('[data-error]')) msg.textContent = errors[msg.dataset.error!] ?? '';
    for (const input of form.querySelectorAll<HTMLInputElement>('[data-field]')) {
      input.setAttribute('aria-invalid', errors[input.dataset.field!] ? 'true' : 'false');
    }
  }

  /** Validates; on failure shows errors and focuses the first bad field. */
  function validated(): Settings | null {
    const { settings, errors } = validateSettings(readDraft());
    showErrors(errors);
    if (settings) return settings;
    const bad = form.querySelector<HTMLInputElement>('[aria-invalid="true"]');
    if (bad && bkPanel.contains(bad)) bkPanel.open = true;
    if (bad && txPanel.contains(bad)) txPanel.open = true;
    bad?.focus();
    toast(words.errors.checkFields, { tone: 'error' });
    return null;
  }

  /* ------------------------------------------------------------ Actions */

  /** From the file whose settings are in the form; added when they are saved. */
  let imported: ImportedCatalogue | null = null;
  const watch = createWatch(() => settingsState(readDraft()));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const s = validated();
    if (!s) return;
    opts.onSave(s, imported);
    imported = null;
    watch.settle();
  });

  byId('settings-export').addEventListener('click', async () => {
    if (imported) {
      // The file would have the imported settings but not the imported vakioviitteet, events and links.
      toast(words.transfer.saveFirst, { tone: 'error' });
      return;
    }
    const s = validated();
    if (!s) return;
    try {
      const saved = await saveFile(JSON.stringify(toSettingsFile(s, opts.getData()), null, 2), {
        fileName: `kirstunvartija-tiedot-${slugify(s.organisation.name, 'yhdistys')}.json`,
        filter: { name: words.transfer.fileType, extensions: ['json'] },
      });
      if (saved) toast(words.transfer.exported);
    } catch {
      toast(words.transfer.exportFailed, { tone: 'error' });
    }
  });

  for (const btn of document.querySelectorAll<HTMLButtonElement>('#settings-view [data-action="import"]')) {
    btn.addEventListener('click', async () => {
      const text = await pickTextFile();
      if (text === null) return;
      let file: unknown = null;
      try {
        file = JSON.parse(text);
      } catch {
        // Told below: null is not a settings file.
      }
      if (isNewerFile(file)) {
        toast(words.transfer.newerFile, { tone: 'error' });
        return;
      }
      const draft = parseSettings(file);
      if (!draft) {
        toast(words.transfer.notSettings, { tone: 'error' });
        return;
      }
      fill(draft);
      imported = parseCatalogue(file);
      toast(imported
        ? words.transfer.read
        : words.transfer.settingsRead, { tone: 'info', ...(imported && { duration: 6000 }) });
    });
  }

  /* --------------------------------------------------------------- Open */

  return {
    open(mode, current, { focusTemplate = false } = {}) {
      const setup = mode === 'setup';
      const page = setup ? words.setup : words;
      title.textContent = page.title;
      intro.textContent = page.intro;
      back.hidden = setup;
      cancel.hidden = setup;
      callout.hidden = !setup;
      byId('settings-export-debts').textContent = exportNote(opts.getData().debts.length);
      save.textContent = page.save;
      document.title = `${page.title} · ${APP_NAME}`;

      imported = null;
      fill(current ?? emptySettings());
      watch.settle();
      txPanel.open = !setup && !txNotice.hidden;

      if (focusTemplate) {
        templatePanel.open = true;
        renderPreview();
        requestAnimationFrame(() => {
          templatePanel.scrollIntoView({ block: 'start', behavior: 'smooth' });
          tplInput.focus({ preventScroll: true });
        });
      } else if (setup) {
        orgName.focus({ preventScroll: true });
      }
    },
    hasUnsaved: () => !view.hidden && (imported !== null || watch.changed()),
  };
}

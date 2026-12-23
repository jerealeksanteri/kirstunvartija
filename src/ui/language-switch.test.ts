import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLanguage, type Language } from '../texts';
import { changeLanguage, initLanguageSwitch, unsavedIn, type ChangeDeps, type Unsaved } from './language-switch';

const NOTHING: Unsaved = { files: false, form: false };

afterEach(() => setLanguage('fi'));

/** Dependencies that write down every call but `unsaved`. */
function recorded(over: Partial<ChangeDeps> = {}) {
  const calls: string[] = [];
  const deps: ChangeDeps = {
    unsaved: () => NOTHING,
    ask: async (question) => (calls.push(`ask ${question}`), true),
    settled: async () => (calls.push('settled'), true),
    store: (next) => (calls.push(`store ${next}`), true),
    tell: (message) => void calls.push(`tell ${message}`),
    reload: () => void calls.push('reload'),
  };
  return { calls, deps: { ...deps, ...over } };
}

describe('unsavedIn', () => {
  const files = (has: boolean) => ({ hasFiles: () => has });
  const form = (has: boolean) => ({ hasUnsaved: () => has });

  it('finds files and typed data in any of the places', () => {
    expect(unsavedIn([])).toEqual(NOTHING);
    expect(unsavedIn([files(false), files(false), form(false), form(false)])).toEqual(NOTHING);
    expect(unsavedIn([files(false), files(true), form(false)])).toEqual({ files: true, form: false });
    expect(unsavedIn([files(false), form(false), form(true)])).toEqual({ files: false, form: true });
    expect(unsavedIn([files(true), form(true)])).toEqual({ files: true, form: true });
  });
});

describe('changeLanguage', () => {
  it('asks nothing when nothing would be lost', async () => {
    const { calls, deps } = recorded();
    expect(await changeLanguage('en', deps)).toBe(true);
    expect(calls).toEqual(['settled', 'store en', 'reload']);
  });

  const FILES = 'Lisätyt tiedostot unohdetaan.';
  const FORM = 'Lomakkeen tallentamattomat tiedot katoavat.';

  it.each([
    [{ files: true, form: false }, `Vaihdetaanko kieli? ${FILES}`],
    [{ files: false, form: true }, `Vaihdetaanko kieli? ${FORM}`],
    [{ files: true, form: true }, `Vaihdetaanko kieli? ${FILES} ${FORM}`],
  ])('asks once before anything else about %o', async (unsaved, question) => {
    const { calls, deps } = recorded({ unsaved: () => unsaved });
    expect(await changeLanguage('en', deps)).toBe(true);
    expect(calls).toEqual([`ask ${question}`, 'settled', 'store en', 'reload']);
  });

  it('asks in the language that is in use', async () => {
    setLanguage('en');
    const { calls, deps } = recorded({ unsaved: () => ({ files: true, form: true }) });
    await changeLanguage('fi', deps);
    expect(calls[0]).toBe('ask Change the language? The files you have added will be forgotten. Unsaved details in the form will be lost.');
  });

  it('changes nothing when the answer is no', async () => {
    const { calls, deps } = recorded({ unsaved: () => ({ files: true, form: false }), ask: async () => false });
    expect(await changeLanguage('en', deps)).toBe(false);
    expect(calls).toEqual([]);
  });

  it('waits for the saving', async () => {
    let settle = (_: boolean) => {};
    const { calls, deps } = recorded({ settled: () => new Promise((resolve) => (settle = resolve)) });
    const changed = changeLanguage('en', deps);
    await new Promise((resolve) => setTimeout(resolve));
    expect(calls).toEqual([]);
    settle(true);
    expect(await changed).toBe(true);
    expect(calls).toEqual(['store en', 'reload']);
  });

  it('asks about what was typed during the wait', async () => {
    let unsaved = NOTHING;
    const { calls, deps } = recorded({
      unsaved: () => unsaved,
      settled: async () => {
        unsaved = { files: false, form: true };
        return true;
      },
    });
    expect(await changeLanguage('en', { ...deps, ask: async (q) => (calls.push(q), false) })).toBe(false);
    expect(calls).toEqual([`Vaihdetaanko kieli? ${FORM}`]);
  });

  it('does not change the language when a change could not be saved', async () => {
    const { calls, deps } = recorded({ settled: async () => false });
    expect(await changeLanguage('en', deps)).toBe(false);
    expect(calls).toEqual(['tell Kieltä ei voi vaihtaa, ennen kuin muutokset on tallennettu.']);
  });

  it('does not reload when the choice cannot be stored', async () => {
    const { calls, deps } = recorded({ store: () => false });
    expect(await changeLanguage('en', deps)).toBe(false);
    expect(calls).toEqual(['settled', 'tell Kieltä ei voitu vaihtaa.']);
  });
});

describe('initLanguageSwitch', () => {
  /** As much of the fieldset as the switch uses. */
  function fakeSwitch() {
    const body = {};
    const page: { body: object; activeElement: object } = { body, activeElement: body };
    let chosen: Language | null = null;
    const radios = (['fi', 'en'] as const).map((value) => {
      const radio = {
        value,
        get checked() {
          return chosen === value;
        },
        set checked(_: boolean) {
          chosen = value;
        },
        focus: () => void (page.activeElement = radio),
      };
      return radio;
    });
    let change = (_: { target: object }) => {};
    const fieldset = {
      disabled: false,
      ownerDocument: page,
      querySelector: (selector: string) => radios.find((r) => selector.includes(`"${r.value}"`)) ?? null,
      addEventListener: (_: string, listener: typeof change) => void (change = listener),
    };
    const checked = () => chosen;
    const pick = (value: Language) => {
      const radio = radios.find((r) => r.value === value)!;
      radio.checked = true;
      change({ target: radio });
    };
    return { fieldset: fieldset as unknown as HTMLFieldSetElement, page, checked, pick };
  }

  it('shows the language in use', () => {
    setLanguage('en');
    const { fieldset, checked } = fakeSwitch();
    initLanguageSwitch(fieldset, recorded().deps);
    expect(checked()).toBe('en');
  });

  it('is disabled during the change, and stays so until the page is loaded again', async () => {
    const { fieldset, pick, checked } = fakeSwitch();
    const { calls, deps } = recorded();
    initLanguageSwitch(fieldset, deps);
    pick('en');
    expect(fieldset.disabled).toBe(true);
    await vi.waitFor(() => expect(calls).toContain('reload'));
    expect([fieldset.disabled, checked()]).toEqual([true, 'en']);
  });

  it('goes back when the change is cancelled, and takes focus back', async () => {
    const { fieldset, pick, checked, page } = fakeSwitch();
    initLanguageSwitch(fieldset, recorded({ unsaved: () => ({ files: true, form: false }), ask: async () => false }).deps);
    pick('en');
    await vi.waitFor(() => expect(fieldset.disabled).toBe(false));
    expect(checked()).toBe('fi');
    expect(page.activeElement).toMatchObject({ value: 'fi' });
  });

  it('leaves focus in a field that is being typed in', async () => {
    const { fieldset, pick, page } = fakeSwitch();
    initLanguageSwitch(fieldset, recorded({ settled: async () => false }).deps);
    const field = {};
    page.activeElement = field;
    pick('en');
    await vi.waitFor(() => expect(fieldset.disabled).toBe(false));
    expect(page.activeElement).toBe(field);
  });
});

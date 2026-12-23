/** The language switch in the top bar. The page is loaded again in the new language, so what is not saved is lost. */
import { language, texts, type Language } from '../texts';

/** What loading the page again would lose. */
export interface Unsaved {
  readonly files: boolean;
  readonly form: boolean;
}

/** A part of the page that can have files, or data typed but not saved. */
export interface Keeper {
  hasFiles?(): boolean;
  hasUnsaved?(): boolean;
}

export const unsavedIn = (places: readonly Keeper[]): Unsaved => ({
  files: places.some((p) => p.hasFiles?.()),
  form: places.some((p) => p.hasUnsaved?.()),
});

export interface ChangeDeps {
  unsaved(): Unsaved;
  ask(question: string): Promise<boolean>;
  /** Waits for the opening of the data and for writes; false when a write has failed. */
  settled(): Promise<boolean>;
  store(next: Language): boolean;
  /** Shows an error. */
  tell(message: string): void;
  reload(): void;
}

function questionAbout({ files, form }: Unsaved): string {
  const words = texts.common.changeLanguage;
  return [words.question, files && words.files, form && words.form].filter(Boolean).join(' ');
}

/** Resolves true when the page is being loaded again. */
export async function changeLanguage(next: Language, deps: ChangeDeps): Promise<boolean> {
  let agreed: Unsaved = { files: false, form: false };
  /** Asks only about what has not been agreed to yet. */
  const agree = async (): Promise<boolean> => {
    const now = deps.unsaved();
    if ((!now.files || agreed.files) && (!now.form || agreed.form)) return true;
    agreed = now;
    return deps.ask(questionAbout(now));
  };

  if (!(await agree())) return false;
  if (!(await deps.settled())) {
    deps.tell(texts.common.changeLanguage.notSaved);
    return false;
  }
  // The page could be used during the wait.
  if (!(await agree())) return false;
  if (!deps.store(next)) {
    deps.tell(texts.common.changeLanguage.failed);
    return false;
  }
  deps.reload();
  return true;
}

/** Shows the language in use and wires the choice. */
export function initLanguageSwitch(fieldset: HTMLFieldSetElement, deps: ChangeDeps): void {
  const current = fieldset.querySelector<HTMLInputElement>(`input[value="${language}"]`);
  if (current) current.checked = true;
  fieldset.addEventListener('change', async (e) => {
    const next = (e.target as HTMLInputElement).value as Language;
    fieldset.disabled = true;
    const changed = await changeLanguage(next, deps).catch((error: unknown) => {
      console.error(error);
      return false;
    });
    if (changed) return;
    fieldset.disabled = false;
    if (!current) return;
    current.checked = true;
    // A disabled radio button loses focus, and the question cannot give it back.
    const { activeElement, body } = fieldset.ownerDocument;
    if (!activeElement || activeElement === body) current.focus();
  });
}

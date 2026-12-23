/** Whether a form has something that the treasurer has typed or chosen and not saved. */
import type { SettingsDraft } from '../domain/settings';

/** What an input, a select and a textarea have in common. */
export interface Control {
  readonly type: string;
  readonly value: string;
  readonly checked?: boolean;
  readonly validity?: { readonly badInput: boolean };
}

/** Equal strings: nothing has changed. A half-typed date reads as empty, so it is told apart by its validity. */
export function formState(controls: Iterable<Control>): string {
  return JSON.stringify([...controls].map(({ type, value, checked, validity }) => {
    if (validity?.badInput) return { incomplete: value };
    return type === 'checkbox' || type === 'radio' ? [value, checked] : value;
  }));
}

/** The state of the settings form. The ids of the sales points do not show, and a blank row is not saved either. */
export function settingsState(d: SettingsDraft): string {
  const salesPoints = d.salesPoints.map(({ label, number }) => [label, number]).filter((texts) => texts.some((t) => t.trim() !== ''));
  return JSON.stringify({ ...d, salesPoints });
}

export interface Watch {
  /** Whether the state differs from the last settled one. */
  changed(): boolean;
  /** The state now has nothing unsaved: the form was just opened, filled, emptied or saved. */
  settle(): void;
  /** Runs a change that the app makes by itself: a form without unsaved changes stays without them. */
  around(change: () => void): void;
}

export function createWatch(read: () => string): Watch {
  let settled = read();
  const changed = () => read() !== settled;
  const settle = () => {
    settled = read();
  };
  return {
    changed,
    settle,
    around(change) {
      const before = changed();
      change();
      if (!before) settle();
    },
  };
}

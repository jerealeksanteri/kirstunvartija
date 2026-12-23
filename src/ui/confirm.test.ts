import { describe, expect, it, vi } from 'vitest';
import { createAsker, type Tick } from './confirm';

const sources = import.meta.glob<string>(['../**/*.ts', '!./confirm.test.ts'], { query: '?raw', import: 'default', eager: true });

/** The browser's own questions, called directly or through `window`, or passed on as a value from `window`. */
const NATIVE = /(?<![\w$.])(?:confirm|alert|prompt)\s*(?:\?\.\s*)?\(|\b(?:window|globalThis|self)\s*(?:\?\.|!?\.)\s*(?:confirm|alert|prompt)\b/;

describe('native dialogs', () => {
  // The desktop app replaces them with functions that show nothing and return a promise, which is always truthy.
  it('are never used: every question goes through askConfirm', () => {
    expect(Object.keys(sources)).toContain('../main.ts');
    expect(Object.keys(sources)).toContain('./confirm.ts');
    const found = Object.entries(sources).flatMap(([name, code]) =>
      code.split('\n').filter((l) => NATIVE.test(l)).map((l) => `${name}: ${l.trim()}`));
    expect(found).toEqual([]);
  });

  it.each(['if (!confirm(q)) return;', 'window.confirm(q)', 'alert("x")', 'window.alert (x)', 'x = prompt(q)', 'const ask = window.confirm;', 'globalThis.confirm(q)'])(
    'the check finds %s', (code) => expect(NATIVE.test(code)).toBe(true));
  it.each(['askConfirm(q)', 'h.ifConfirmed(q, f)', 'confirmPrices(m)', "icon('alert')"])(
    'the check leaves %s alone', (code) => expect(NATIVE.test(code)).toBe(false));
});

describe('createAsker', () => {
  it('resolves with the answer, and only the first one counts', async () => {
    let answer!: (ok: boolean) => void;
    const ask = createAsker((_, a) => { answer = a; });
    const yes = ask('Poistetaanko?');
    answer(true);
    answer(false);
    expect(await yes).toBe(true);
    const no = ask('Poistetaanko?');
    answer(false);
    answer(true);
    expect(await no).toBe(false);
  });

  it('a second question while one is open is refused, and the first one still waits', async () => {
    const shown: string[] = [];
    let answer!: (ok: boolean) => void;
    const ask = createAsker((q, a) => { shown.push(q); answer = a; });
    const first = ask('Yksi?');
    expect(await ask('Kaksi?')).toBe(false);
    answer(true);
    expect(await first).toBe(true);
    expect(shown).toEqual(['Yksi?']);
  });

  it('an error while showing the question is a no, and the next question can be asked', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let broken = true;
    const ask = createAsker((_, answer) => {
      if (broken) throw new Error('no dialog');
      answer(true);
    });
    expect(await ask('Yksi?')).toBe(false);
    broken = false;
    expect(await ask('Kaksi?')).toBe(true);
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });

  it('passes the tick box on, and its last state is known when the answer comes', async () => {
    let shown: Tick | undefined;
    let answer!: (ok: boolean) => void;
    const ask = createAsker((_, a, tick) => { shown = tick; answer = a; });
    const tick: Tick = { label: 'Myös tämä', hint: 'Selitys', value: false };
    const asked = ask('Suljetaanko?', tick);
    expect(shown).toBe(tick);
    shown!.value = true;
    answer(true);
    expect(await asked).toBe(true);
    expect(tick.value).toBe(true);
  });

  it('a question without a tick box has none', async () => {
    const show = vi.fn((_: string, answer: (ok: boolean) => void, _tick?: Tick) => answer(true));
    await createAsker(show)('Poistetaanko?');
    expect(show.mock.calls[0]![2]).toBeUndefined();
  });
});

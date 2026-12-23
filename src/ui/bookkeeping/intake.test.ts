import { describe, expect, it, vi } from 'vitest';
import { createIntake, type Entry } from './intake';

const entry = (name: string, kind: Entry['kind'] = 'report'): Entry => ({ name, kind, bytes: new Uint8Array() });

/** An intake whose questions wait for `answer`; each batch is read when its promise resolves. */
function setup() {
  const questions: { text: string; answer(ok: boolean): void }[] = [];
  const updates: string[][] = [];
  const intake = createIntake({
    ask: (text) => new Promise((resolve) => questions.push({ text, answer: resolve })),
    onChange: () => updates.push(intake.entries().map((e) => e.name)),
  });
  const add = (...batch: Entry[]) => intake.add(async () => batch);
  return { intake, questions, updates, add, names: () => intake.entries().map((e) => e.name) };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('createIntake', () => {
  it('adds files in order; the same name again replaces the file', async () => {
    const t = setup();
    await t.add(entry('a'), entry('s', 'statement'));
    await t.add(entry('b'), entry('a'));
    expect(t.names()).toEqual(['s', 'b', 'a']);
    await t.add(entry('s', 'statement'));
    expect(t.questions).toEqual([]);
    expect(t.names()).toEqual(['b', 'a', 's']);
  });

  it('asks before another statement replaces the first one', async () => {
    const t = setup();
    await t.add(entry('s1', 'statement'));
    const yes = t.add(entry('s2', 'statement'), entry('a'));
    await settle();
    expect(t.questions.map((q) => q.text)).toEqual(['Korvataanko tiliote s1 tiedostolla s2?']);
    t.questions[0]!.answer(true);
    await yes;
    expect(t.names()).toEqual(['s2', 'a']);
  });

  it('a refusal leaves out only that file', async () => {
    const t = setup();
    await t.add(entry('s1', 'statement'), entry('x'));
    const no = t.add(entry('x', 'statement'), entry('a'));
    await settle();
    t.questions[0]!.answer(false);
    await no;
    expect(t.names()).toEqual(['s1', 'x', 'a']);
    expect(t.intake.entries().map((e) => e.kind)).toEqual(['statement', 'report', 'report']);
  });

  it('files dropped during a question wait for their turn', async () => {
    const t = setup();
    await t.add(entry('s1', 'statement'));
    const first = t.add(entry('s2', 'statement'), entry('a'));
    const second = t.add(entry('b'), entry('s3', 'statement'));
    await settle();
    expect(t.questions).toHaveLength(1);
    t.questions[0]!.answer(true);
    await first;
    await settle();
    expect(t.questions.map((q) => q.text)[1]).toBe('Korvataanko tiliote s2 tiedostolla s3?');
    t.questions[1]!.answer(true);
    await second;
    expect(t.names()).toEqual(['a', 'b', 's3']);
    expect(t.updates).toEqual([['s1'], ['s2', 'a'], ['a', 'b', 's3']]);
  });

  it('a file removed during the question stays removed', async () => {
    const t = setup();
    await t.add(entry('s1', 'statement'), entry('a'));
    const add = t.add(entry('s2', 'statement'));
    await settle();
    t.intake.remove('a');
    t.questions[0]!.answer(true);
    await add;
    expect(t.names()).toEqual(['s2']);
  });

  it('an answer after the page was left changes nothing, and neither do files that were still waiting', async () => {
    const t = setup();
    await t.add(entry('s1', 'statement'));
    const first = t.add(entry('s2', 'statement'), entry('a'));
    const second = t.add(entry('b'));
    await settle();
    t.intake.clear();
    const later = t.add(entry('new'));
    t.questions[0]!.answer(true);
    await Promise.all([first, second, later]);
    expect(t.names()).toEqual(['new']);
  });

  it('a batch that could not be read does not stop the next one', async () => {
    const t = setup();
    const none = t.add();
    const next = t.add(entry('a'));
    await Promise.all([none, next]);
    expect(t.names()).toEqual(['a']);
    expect(t.updates).toEqual([['a']]);
  });

  describe('hasFiles', () => {
    /** Adds a batch that is read until `end` or `fail` is called. */
    function slow(t: ReturnType<typeof setup>) {
      let end!: (batch: readonly Entry[]) => void;
      let fail!: (error: Error) => void;
      const read = new Promise<readonly Entry[]>((resolve, reject) => {
        end = resolve;
        fail = reject;
      });
      return { done: t.intake.add(() => read), end, fail };
    }

    it('counts files that are still being read or waiting for their turn', async () => {
      const t = setup();
      expect(t.intake.hasFiles()).toBe(false);
      const first = slow(t);
      const second = slow(t);
      expect(t.intake.hasFiles()).toBe(true);
      first.end([]);
      await first.done;
      expect(t.intake.hasFiles()).toBe(true);
      second.end([entry('a')]);
      await second.done;
      expect(t.intake.hasFiles()).toBe(true);
      t.intake.remove('a');
      expect(t.intake.hasFiles()).toBe(false);
    });

    it('does not count files that could not be read', async () => {
      const t = setup();
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
      const files = slow(t);
      files.fail(new Error('gone'));
      await files.done;
      expect(logged).toHaveBeenCalledOnce();
      logged.mockRestore();
      expect(t.intake.hasFiles()).toBe(false);
    });

    it('does not count files whose reading was dropped, and their end does not hide newer ones', async () => {
      const t = setup();
      const old = slow(t);
      await settle();
      t.intake.clear();
      expect(t.intake.hasFiles()).toBe(false);
      const newer = slow(t);
      old.end([entry('old')]);
      await old.done;
      expect(t.intake.hasFiles()).toBe(true);
      newer.end([]);
      await newer.done;
      expect(t.intake.hasFiles()).toBe(false);
    });
  });
});

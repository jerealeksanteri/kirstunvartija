import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Statement } from './db/types';
import { createQueue, type SaveStatus } from './queue';

const batch = (name: string): Statement[] => [{ sql: name }];

/** A write that stays open until the test settles it. */
function manualWrite() {
  const calls: { name: string; resolve: () => void; reject: () => void }[] = [];
  const write = (statements: readonly Statement[]) =>
    new Promise<void>((resolve, reject) => {
      calls.push({ name: statements[0]!.sql, resolve, reject: () => reject(new Error('disk full')) });
    });
  return { calls, write, names: () => calls.map((c) => c.name) };
}

/** A write that fails while `broken` is set, and lists what it wrote. */
function switchWrite() {
  const disk = { broken: true, tried: [] as string[], written: [] as string[] };
  const write = async (statements: readonly Statement[]) => {
    disk.tried.push(statements[0]!.sql);
    if (disk.broken) throw new Error('disk full');
    disk.written.push(statements[0]!.sql);
  };
  return { disk, write };
}

const tick = () => new Promise((resolve) => setTimeout(resolve));

const logged = vi.fn();
beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(logged));
afterEach(() => {
  vi.restoreAllMocks();
  logged.mockReset();
});

describe('createQueue', () => {
  it('writes in order, one batch at a time', async () => {
    const { calls, write, names } = manualWrite();
    const queue = createQueue(write);
    queue.add(batch('A'));
    queue.add(batch('B'));
    queue.retry();
    await tick();
    expect(names()).toEqual(['A']);
    expect(queue.status).toBe('saving');
    calls[0]!.resolve();
    await tick();
    expect(names()).toEqual(['A', 'B']);
    calls[1]!.resolve();
    await queue.idle();
    expect(queue.status).toBe('saved');
  });

  it('a failed write stays first and nothing overtakes it', async () => {
    const { disk, write } = switchWrite();
    const queue = createQueue(write);
    queue.add(batch('A'));
    await queue.idle();
    expect(queue.status).toBe('failed');
    queue.add(batch('B'));
    expect(queue.status).toBe('saving');
    await queue.idle();
    expect(disk.tried).toEqual(['A', 'A']);
    disk.broken = false;
    queue.add(batch('C'));
    await queue.idle();
    expect(disk.written).toEqual(['A', 'B', 'C']);
    expect(queue.status).toBe('saved');
  });

  it('retry writes everything that waited', async () => {
    const { disk, write } = switchWrite();
    const queue = createQueue(write);
    queue.add(batch('A'));
    queue.add(batch('B'));
    await queue.idle();
    await tick();
    expect(disk.tried).toEqual(['A']); // no retry on its own
    disk.broken = false;
    queue.retry();
    await queue.idle();
    expect(disk.written).toEqual(['A', 'B']);
    expect(queue.status).toBe('saved');
  });

  it('a write that throws at once is a failed write', async () => {
    const queue = createQueue(() => {
      throw new Error('no bridge');
    });
    queue.add(batch('A'));
    await queue.idle();
    expect(queue.status).toBe('failed');
  });

  it('tells each listener only about real changes, also when another one adds more', async () => {
    const { disk, write } = switchWrite();
    disk.broken = false;
    const queue = createQueue(write);
    let more = true;
    queue.onStatus((s) => {
      if (s !== 'saved' || !more) return;
      more = false;
      queue.add(batch('B'));
    });
    const seen: SaveStatus[] = [];
    queue.onStatus((s) => seen.push(s));
    queue.add(batch('A'));
    await queue.idle();
    expect(disk.written).toEqual(['A', 'B']);
    expect(seen).toEqual(['saving', 'saved']);
  });

  it('a retry from a listener keeps the queue busy', async () => {
    const { disk, write } = switchWrite();
    const queue = createQueue(write);
    queue.onStatus((s) => {
      if (s !== 'failed') return;
      disk.broken = false;
      queue.retry();
    });
    queue.add(batch('A'));
    await queue.idle();
    expect(disk.written).toEqual(['A']);
    expect(queue.status).toBe('saved');
  });

  it('a listener that throws stops neither the writing nor the other listeners', async () => {
    const { disk, write } = switchWrite();
    const queue = createQueue(write);
    const broken = new Error('render failed');
    queue.onStatus(() => {
      throw broken;
    });
    const seen: SaveStatus[] = [];
    queue.onStatus((s) => seen.push(s));
    queue.add(batch('A'));
    await queue.idle();
    disk.broken = false;
    queue.add(batch('B'));
    await queue.idle();
    expect(disk.written).toEqual(['A', 'B']);
    expect(seen).toEqual(['saving', 'failed', 'saving', 'saved']);
    expect(logged.mock.calls.filter(([e]) => e === broken)).toHaveLength(4);
  });

  it('logs why a write failed', async () => {
    const error = new Error('disk full');
    const queue = createQueue(async () => {
      throw error;
    });
    queue.add(batch('A'));
    await queue.idle();
    expect(logged.mock.calls).toEqual([[error]]);
  });
});

/** Writes batches to the database one at a time, in the order they were added. */

import type { Statement } from './db/types';

export type SaveStatus = 'saved' | 'saving' | 'failed';

export interface WriteQueue {
  add(batch: readonly Statement[]): void;
  /** Tries again from the batch that failed. */
  retry(): void;
  readonly status: SaveStatus;
  onStatus(fn: (s: SaveStatus) => void): void;
  /** Resolves when nothing is being written, also when a failure has stopped the queue. */
  idle(): Promise<void>;
}

export function createQueue(write: (batch: readonly Statement[]) => Promise<void>): WriteQueue {
  const pending: (readonly Statement[])[] = [];
  const listeners: (() => void)[] = [];
  let waiting: (() => void)[] = [];
  let status: SaveStatus = 'saved';
  let running = false;

  function setStatus(next: SaveStatus): void {
    status = next;
    for (const notify of listeners) notify();
  }

  /**
   * A batch is a difference from the ones before it, so it leaves the queue only once written, and a failure stops
   * everything behind it until the next `add` or `retry`.
   */
  async function run(): Promise<void> {
    if (running || !pending.length) return;
    running = true;
    setStatus('saving');
    let failed = false;
    while (pending.length && !failed) {
      try {
        // The wrapper turns a synchronous throw into a rejection.
        await (async () => write(pending[0]!))();
        pending.shift();
      } catch (error) {
        console.error(error);
        failed = true;
      }
    }
    running = false;
    setStatus(failed ? 'failed' : 'saved');
    // A listener may have started the queue again.
    if (running) return;
    for (const resolve of waiting) resolve();
    waiting = [];
  }

  return {
    add(batch) {
      pending.push(batch);
      void run();
    },
    retry: () => void run(),
    get status() {
      return status;
    },
    onStatus(fn) {
      // Each listener remembers what it heard: one before it may have changed the status again.
      let heard = status;
      listeners.push(() => {
        if (heard === status) return;
        heard = status;
        try {
          fn(status);
        } catch (error) {
          // A view that fails to draw must not affect the saving or the other listeners.
          console.error(error);
        }
      });
    },
    idle: () => (running ? new Promise((resolve) => waiting.push(resolve)) : Promise.resolve()),
  };
}

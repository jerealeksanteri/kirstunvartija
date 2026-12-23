/** The app's data: read from memory, and every change written to the database behind it. */

import type { AppData } from '../domain/data';
import type { Statement } from './db/types';
import { diffStatements } from './db/write';
import { createQueue, type WriteQueue } from './queue';

export interface AppStore {
  readonly data: AppData;
  /** Changes the data at once and queues the difference as one batch. */
  update(next: AppData): void;
  onChange(fn: () => void): void;
  readonly saves: WriteQueue;
}

export function createStore(data: AppData, write: (batch: readonly Statement[]) => Promise<void>): AppStore {
  const saves = createQueue(write);
  const listeners: (() => void)[] = [];
  let current = data;

  return {
    get data() {
      return current;
    },
    update(next) {
      // Computed first: if it throws, memory stays as it was.
      const batch = diffStatements(current, next);
      current = next;
      if (batch.length) saves.add(batch);
      for (const listener of listeners) {
        try {
          listener();
        } catch (error) {
          // The change is made: the other views must still hear of it.
          console.error(error);
        }
      }
    },
    onChange: (fn) => void listeners.push(fn),
    saves,
  };
}

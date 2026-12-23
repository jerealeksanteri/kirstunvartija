/** The files of Kirjanpito, in memory only. Batches are taken one at a time, so a question never mixes two of them. */
import { texts } from '../../texts';
import type { FileKind, InputFile } from '../../domain/bookkeeping';
import { createReading } from '../reading';

export interface Entry extends InputFile {
  readonly kind: FileKind;
}

export interface Intake {
  entries(): readonly Entry[];
  /** Whether there are files, or some are still being read or asked about. */
  hasFiles(): boolean;
  /** Adds what `read` gives, after every batch added before it. */
  add(read: () => Promise<readonly Entry[]>): Promise<void>;
  remove(name: string): void;
  /** Drops the files, and also the batches that are still being read or asked about. */
  clear(): void;
}

export function createIntake(deps: { ask(question: string): Promise<boolean>; onChange(): void }): Intake {
  let entries: readonly Entry[] = [];
  let generation = 0;
  const reading = createReading();
  let queue: Promise<void> = Promise.resolve();

  async function take(read: () => Promise<readonly Entry[]>, gen: number): Promise<void> {
    if (gen !== generation) return;
    const incoming = await read();
    if (gen !== generation || incoming.length === 0) return;
    for (const entry of incoming) {
      // The same file again replaces itself; only another statement is asked about.
      const old = entry.kind === 'statement' ? entries.find((e) => e.kind === 'statement' && e.name !== entry.name) : undefined;
      if (old) {
        const yes = await deps.ask(texts.bookkeeping.files.replaceStatement(old.name, entry.name));
        if (gen !== generation) return;
        if (!yes) continue;
      }
      entries = [...entries.filter((e) => e !== old && e.name !== entry.name), entry];
    }
    deps.onChange();
  }

  return {
    entries: () => entries,
    hasFiles: () => entries.length > 0 || reading.active(),
    add(read) {
      const gen = generation;
      queue = reading.during(() => queue.then(() => take(read, gen))).catch((error: unknown) => console.error(error));
      return queue;
    },
    remove(name) {
      entries = entries.filter((e) => e.name !== name);
      deps.onChange();
    },
    clear() {
      generation++;
      reading.drop();
      entries = [];
    },
  };
}

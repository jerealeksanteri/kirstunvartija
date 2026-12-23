import { describe, expect, it } from 'vitest';
import { createReading } from './reading';

/** A batch of files that is read until `end` or `fail` is called. */
function batch() {
  let end!: () => void;
  let fail!: (error: Error) => void;
  const done = new Promise<void>((resolve, reject) => {
    end = resolve;
    fail = reject;
  });
  return { read: () => done, end, fail };
}

describe('createReading', () => {
  it('is active from the start of a batch to its end', async () => {
    const reading = createReading();
    const files = batch();
    expect(reading.active()).toBe(false);
    const done = reading.during(files.read);
    expect(reading.active()).toBe(true);
    files.end();
    await done;
    expect(reading.active()).toBe(false);
  });

  it('is active until the last of several batches has ended', async () => {
    const reading = createReading();
    const [first, second] = [batch(), batch()];
    const done = [reading.during(first.read), reading.during(second.read)];
    second.end();
    await done[1];
    expect(reading.active()).toBe(true);
    first.end();
    await done[0];
    expect(reading.active()).toBe(false);
  });

  it('ends when the reading fails, and passes the error on', async () => {
    const reading = createReading();
    const files = batch();
    const done = reading.during(files.read);
    files.fail(new Error('gone'));
    await expect(done).rejects.toThrow('gone');
    expect(reading.active()).toBe(false);
  });

  it('forgets a dropped batch at once, and its end does not end a newer one', async () => {
    const reading = createReading();
    const [old, newer] = [batch(), batch()];
    const dropped = reading.during(old.read);
    reading.drop();
    expect(reading.active()).toBe(false);
    const done = reading.during(newer.read);
    old.end();
    await dropped;
    expect(reading.active()).toBe(true);
    newer.end();
    await done;
    expect(reading.active()).toBe(false);
  });
});

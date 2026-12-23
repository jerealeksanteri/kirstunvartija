/** Which batches of files are being read: until the end their files are in no list, but leaving the page loses them. */
export interface Reading {
  active(): boolean;
  /** Does `read`, and counts it until it ends, fails or is dropped. */
  during(read: () => Promise<void>): Promise<void>;
  /** Forgets the batches that are being read now. */
  drop(): void;
}

export function createReading(): Reading {
  const batches = new Set<symbol>();
  return {
    active: () => batches.size > 0,
    async during(read) {
      const batch = Symbol();
      batches.add(batch);
      try {
        await read();
      } finally {
        batches.delete(batch);
      }
    },
    drop: () => batches.clear(),
  };
}

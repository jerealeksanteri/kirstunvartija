export function normaliseRef(ref: string): string {
  return ref.replace(/\D+/g, '').replace(/^0+/, '');
}

/** Shorter reference first, then lexically, so 987 comes before 1834. */
export function compareRefs(a: string, b: string): number {
  return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
}

/** Finds known references in free text; digit groups split by spaces may be joined. */
export function findReferences(text: string, known: ReadonlySet<string>): string[] {
  const found = new Set<string>();
  for (const run of text.match(/\d+(?:[  ]\d+)*/g) ?? []) {
    const groups = run.split(/[  ]/);
    for (let i = 0; i < groups.length; i++) {
      let joined = '';
      for (let j = i; j < groups.length; j++) {
        joined += groups[j];
        const ref = normaliseRef(joined);
        if (ref !== '' && known.has(ref)) found.add(ref);
      }
    }
  }
  return [...found].sort();
}

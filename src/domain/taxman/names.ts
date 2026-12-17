export type Tier = 'certain' | 'likely' | 'weak' | 'none';

export const TIER_RANK: Readonly<Record<Tier, number>> = { certain: 3, likely: 2, weak: 1, none: 0 };

/** Lower-cased, accent-folded, unique, sorted words of a name. */
export function nameWords(raw: string): string[] {
  const folded = raw.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  return [...new Set(folded.split(/[^a-z]+/).filter((w) => w !== ''))].sort();
}

function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (i === a.length || i === b.length) return true; // equal or one trailing char
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

function closeWords(a: string, b: string): boolean {
  if (a === b) return false;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length >= 3 && long.startsWith(short)) return true;
  return a.length >= 4 && b.length >= 4 && withinOneEdit(a, b);
}

export function compareNames(registrant: readonly string[], payer: readonly string[]): Tier {
  const reg = [...new Set(registrant)];
  const pay = new Set(payer);
  const missing = reg.filter((w) => !pay.has(w));
  if (reg.length >= 2) {
    if (missing.length === 0) return 'certain';
    const [odd] = missing;
    if (missing.length === 1 && odd !== undefined) {
      const used = new Set(reg);
      if ([...pay].some((p) => !used.has(p) && closeWords(odd, p))) return 'likely';
    }
  }
  return reg.some((w) => w.length >= 3 && pay.has(w)) ? 'weak' : 'none';
}

export function bestTier(
  registrantSources: readonly (readonly string[])[],
  payerSources: readonly (readonly string[])[],
): Tier {
  let best: Tier = 'none';
  for (const r of registrantSources) {
    for (const p of payerSources) {
      const t = compareNames(r, p);
      if (TIER_RANK[t] > TIER_RANK[best]) best = t;
    }
  }
  return best;
}

import { describe, expect, it } from 'vitest';
import type { EventItem } from '../catalogue';
import { e26, e27 } from './fixtures';
import { ownEvent } from './own-event';

const other: EventItem = { ...e26, id: 'other', reference: '1847', start: '2027-01-01' };

describe('ownEvent', () => {
  it.each([
    ['2026-11-01', 'e26'],
    ['2027-10-31', 'e26'],
    ['2027-11-01', 'e27'],
    ['2026-01-01', 'e26'], // before the first start: the first event
  ])('a payment on %s belongs to %s', (date, id) => {
    expect(ownEvent('1834', date, [e26, e27, other])?.id).toBe(id);
    expect(ownEvent('1834', date, [other, e27, e26])?.id).toBe(id);
  });

  it('an event without a start is the first', () => {
    const undated: EventItem = { ...e26, id: 'undated', start: '', due: '2025-11-30' };
    expect(ownEvent('1834', '2026-10-31', [e26, undated, e27])?.id).toBe('undated');
    expect(ownEvent('1834', '2026-11-01', [e26, undated, e27])?.id).toBe('e26');
  });

  it('is null for a reference without events', () => {
    expect(ownEvent('2045', '2026-11-05', [e26, e27])).toBeNull();
    expect(ownEvent('1834', '2026-11-05', [])).toBeNull();
  });
});

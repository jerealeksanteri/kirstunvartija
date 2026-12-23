import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openFailure, openTauriDb } from './tauri';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
beforeEach(() => void invoke.mockReset());

describe('openFailure', () => {
  it.each(['missing', 'locked', 'failed'] as const)('passes on what the bridge says: %s', (kind) => {
    expect(openFailure({ kind, path: '/x.db', detail: 'why' })).toEqual({ ok: false, kind, path: '/x.db', detail: 'why' });
  });

  it.each<[string, unknown, string]>([
    ['a string', 'command db_open not found', 'command db_open not found'],
    ['an Error', new Error('no bridge'), 'no bridge'],
    ["the engine's own error, whose message can quote a value", new SyntaxError('"Testi Asiakas" is not valid JSON'), 'SyntaxError'],
    ['an unknown kind', { kind: 'other', detail: 'why' }, 'why'],
    ['an incomplete object', { kind: 'missing' }, 'unknown error'],
    ['nothing', undefined, 'unknown error'],
  ])('%s is a failure, never a missing file', (_, error, detail) => {
    expect(openFailure(error)).toEqual({ ok: false, kind: 'failed', path: '', detail });
  });
});

describe('openTauriDb', () => {
  it('opens the file and passes the statements to the bridge', async () => {
    invoke.mockResolvedValueOnce('/x.db');
    const r = await openTauriDb(true);
    if (!r.ok) throw new Error(r.detail);
    expect(r.path).toBe('/x.db');
    invoke.mockResolvedValueOnce([{ a: 1 }]);
    expect(await r.db.select('SELECT 1 AS a')).toEqual([{ a: 1 }]);
    await r.db.batch([{ sql: 'DELETE FROM meta' }]);
    expect(invoke.mock.calls).toEqual([
      ['db_open', { create: true }],
      ['db_select', { sql: 'SELECT 1 AS a', params: [] }],
      ['db_batch', { statements: [{ sql: 'DELETE FROM meta' }] }],
    ]);
  });

  it('a failure to open is a result', async () => {
    invoke.mockRejectedValueOnce({ kind: 'locked', path: '/x.db', detail: 'database is locked' });
    expect(await openTauriDb(false)).toEqual({ ok: false, kind: 'locked', path: '/x.db', detail: 'database is locked' });
  });

  it("the bridge's text errors become Errors", async () => {
    invoke.mockResolvedValueOnce('/x.db');
    const r = await openTauriDb(false);
    if (!r.ok) throw new Error(r.detail);
    invoke.mockRejectedValue('disk I/O error');
    await expect(r.db.select('SELECT 1')).rejects.toEqual(new Error('disk I/O error'));
    await expect(r.db.batch([])).rejects.toEqual(new Error('disk I/O error'));
  });

  it('a real error is passed on unchanged, so that its name is known when it is shown', async () => {
    invoke.mockResolvedValueOnce('/x.db');
    const r = await openTauriDb(false);
    if (!r.ok) throw new Error(r.detail);
    const error = new TypeError('Testi Asiakas');
    invoke.mockRejectedValue(error);
    await expect(r.db.select('SELECT 1')).rejects.toBe(error);
    await expect(r.db.batch([])).rejects.toBe(error);
  });
});

/**
 * Opens the database when the app starts. The old data is moved until the move is verified, and data that is missing
 * or cannot be read is a failure, never a first launch.
 */

import { emptyData, type AppData } from '../domain/data';
import { hasLegacy, migrateLegacy, type MigrationReport } from '../domain/legacy/migrate';
import { loadAll, readMeta } from './db/read';
import { SCHEMA_VERSION, upgradeSchema, userVersion } from './db/schema';
import type { OpenResult } from './db/tauri';
import type { Db } from './db/types';
import { clearStatements, diffStatements, metaStatement } from './db/write';
import type { LegacyStorage } from './legacy';
import { reason } from './reason';
import { createStore, type AppStore } from './store';

/** `restore` and `fresh` are the treasurer's answers to a missing database. */
export type StartChoice = 'normal' | 'restore' | 'fresh';

export interface StartFailure {
  readonly kind: 'failed' | 'locked' | 'newer' | 'missing' | 'migration';
  /** '' when the file's place is not known. */
  readonly path: string;
  /** Shown on the screen, so it never contains stored data. */
  readonly detail: string;
  /** Only with `missing`: old settings or links are still there. */
  readonly canRestore: boolean;
  /** Only with `migration`: there was old data to move, and it is still there. */
  readonly oldData: boolean;
}

export type StartResult =
  | {
      readonly ok: true;
      readonly store: AppStore;
      readonly report: MigrationReport | null;
      /** The treasurer has acknowledged the report: it is not given again. */
      reportShown(): void;
    }
  | { readonly ok: false; readonly failure: StartFailure };

export interface StartDeps {
  open(create: boolean): Promise<OpenResult>;
  readonly legacy: LegacyStorage;
  newId(): string;
}

/** What must be the same after the data has been written and read back. */
function summary(d: AppData): string {
  const decisions = Object.values(d.taxman.decisions);
  return JSON.stringify([
    d.refs.length,
    d.events.length,
    d.links.length,
    d.used.length,
    decisions.length,
    decisions.reduce((sum, list) => sum + list.length, 0),
    Object.keys(d.taxman.mappings).length,
    d.settings,
  ]);
}

/** Replaces whatever an unfinished move left behind. Only for a database that is not finished. */
async function writeFirstData(db: Db, data: AppData, report: MigrationReport | null): Promise<void> {
  await db.batch([
    ...clearStatements(),
    ...diffStatements(emptyData(), data),
    metaStatement('migration', 'pending'),
    // Together with the rows, so that it is there whenever they are; it is not given before the database is finished.
    ...(report ? [metaStatement('report', JSON.stringify(report))] : []),
  ]);
  if (summary(await loadAll(db)) !== summary(data)) throw new Error('the data read back differs from what was written');
  await markDone(db, report !== null);
}

/** Only what this database has moved may be removed from the old place. */
const markDone = (db: Db, moved: boolean): Promise<void> =>
  db.batch([metaStatement('migration', 'done'), metaStatement('cleanup', moved ? 'pending' : 'done')]);

/** The data is safe already, so an error only leaves the rest for the next start. */
async function finishCleanup(db: Db, legacy: LegacyStorage, marker: boolean): Promise<void> {
  try {
    if ((await readMeta(db, 'cleanup')) === 'pending') {
      // The marker first: with the decisions gone and no marker, a lost file would look like a first launch.
      legacy.setMarker();
      legacy.removeTaxman();
      await db.batch([metaStatement('cleanup', 'done')]);
    } else if (!marker) legacy.setMarker();
  } catch (error) {
    console.error(error);
  }
}

function isReport(x: unknown): x is MigrationReport {
  if (typeof x !== 'object' || x === null) return false;
  const r = x as Partial<Record<keyof MigrationReport, unknown>>;
  return [r.refs, r.events, r.links, r.skipped, r.skippedUnnamed].every(Number.isInteger)
    && Array.isArray(r.skippedRefs) && r.skippedRefs.every((ref) => typeof ref === 'string')
    && typeof r.settingsLost === 'boolean';
}

/** Null also when the stored report cannot be read: it must not keep the app from starting. */
async function readReport(db: Db): Promise<MigrationReport | null> {
  try {
    const report: unknown = JSON.parse((await readMeta(db, 'report')) ?? 'null');
    return isReport(report) ? report : null;
  } catch (error) {
    console.error(error);
    return null;
  }
}

export async function start(deps: StartDeps, choice: StartChoice = 'normal'): Promise<StartResult> {
  const { legacy } = deps;
  let path = '';
  /** What an exception means at this point. */
  let phase: 'failed' | 'migration' = 'failed';
  let moving = false;

  const fail = (kind: StartFailure['kind'], detail: string, canRestore = false): StartResult =>
    ({ ok: false, failure: { kind, path, detail, canRestore, oldData: kind === 'migration' && moving } });
  const missing = (detail: string): StartResult => {
    const { settings, links } = legacy.read();
    return fail('missing', detail, settings !== undefined || links !== undefined);
  };

  try {
    const marker = legacy.hasMarker();
    /** This computer has had a finished database, and the treasurer has not said what to do without it. */
    const mustExist = marker && choice === 'normal';
    const opened = await deps.open(!mustExist);
    path = opened.path;
    if (!opened.ok) return opened.kind === 'missing' ? missing(opened.detail) : fail(opened.kind, opened.detail);

    const { db } = opened;
    const version = await userVersion(db);
    if (version > SCHEMA_VERSION) return fail('newer', `schema version ${version}, this app knows ${SCHEMA_VERSION}`);
    // Before the schema is created: an empty file stays as it is.
    if (mustExist && version === 0) return missing('the database file is empty');

    await upgradeSchema(db);
    // A finished database is only read here, whatever the choice was.
    if ((await readMeta(db, 'migration')) !== 'done') {
      if (mustExist) return missing('the database was never finished');
      const raw = legacy.read();
      const old = choice !== 'fresh' && hasLegacy(raw);
      // An unfinished move whose old data is gone: its rows were written all at once, and may be the last copy.
      const keep = choice !== 'fresh' && !old && summary(await loadAll(db)) !== summary(emptyData());
      const moved = old ? migrateLegacy(raw, deps.newId) : null;
      phase = 'migration';
      moving = old || keep;
      if (keep) await markDone(db, true);
      else await writeFirstData(db, moved?.data ?? emptyData(), moved?.report ?? null);
      phase = 'failed';
    }

    const store = createStore(await loadAll(db), (batch) => db.batch(batch));
    await finishCleanup(db, legacy, marker);
    return {
      ok: true,
      store,
      report: await readReport(db),
      // Through the queue, so that it cannot meet another write. If it fails, the report comes back.
      reportShown: () => store.saves.add([metaStatement('report', null)]),
    };
  } catch (error) {
    console.error(error);
    return fail(phase, reason(error));
  }
}

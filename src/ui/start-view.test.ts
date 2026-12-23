import { describe, expect, it } from 'vitest';
import type { StartFailure } from '../services/startup';
import { GUIDE_URL } from '../config';
import { createChooser, describeCrash, describeFailure, openGuide } from './start-view';

const PATH = '/Users/testi/kirstunvartija.db';
const failure = (kind: StartFailure['kind'], over: Partial<StartFailure> = {}): StartFailure => ({
  kind, path: PATH, detail: 'disk I/O error', canRestore: false, oldData: false, ...over,
});

const RETRY = { label: 'Yritä uudelleen', choice: 'normal' };
const RESTORE = { label: 'Palauta vanhat asetukset ja linkit', choice: 'restore' };
const FRESH = { label: 'Aloita alusta', choice: 'fresh' };

describe('describeFailure', () => {
  it.each([
    ['failed', failure('failed'), 'Tietokantaa ei voitu avata.'],
    ['locked', failure('locked'), 'Sovellus on jo auki toisessa ikkunassa.'],
    ['newer', failure('newer'), 'Tiedot on tallennettu uudemmalla versiolla. Päivitä sovellus.'],
    ['migration', failure('migration', { oldData: true }), 'Vanhoja tietoja ei voitu siirtää. Ne ovat tallella. Yritä uudelleen.'],
  ])('%s: its title, and trying again is the only choice', (_, f, title) => {
    const t = describeFailure(f);
    expect(t.title).toBe(title);
    expect(t.actions).toEqual([RETRY]);
  });

  it('missing: the old data can be restored only when it is still there', () => {
    const t = describeFailure(failure('missing', { canRestore: true }));
    expect(t.title).toBe('Tietokantaa ei löydy, vaikka se on ollut tällä koneella.');
    expect(t.actions).toEqual([RETRY, RESTORE, FRESH]);
    expect(describeFailure(failure('missing')).actions).toEqual([RETRY, FRESH]);
  });

  it('never claims that there is old data when none was being moved', () => {
    const t = describeFailure(failure('migration', { oldData: false }));
    expect(t.title).toBe('Tietokantaa ei voitu avata.');
    expect(`${t.title} ${t.text}`).not.toContain('Vanhoja');
  });

  it.each(['failed', 'locked', 'newer', 'migration', 'missing'] as const)('%s: the text has the path and the detail', (kind) => {
    const { text } = describeFailure(failure(kind));
    expect(text).toContain(PATH);
    expect(text).toContain('disk I/O error');
    expect(describeFailure(failure(kind, { detail: '' })).text).not.toContain('Syy');
  });

  it.each(['failed', 'missing'] as const)('%s: an unknown path leaves its line out', (kind) => {
    const { text } = describeFailure(failure(kind, { path: '' }));
    expect(text).not.toContain('Tiedosto:');
    expect(text).toContain('disk I/O error');
  });

  it('missing: tells how to put a backup back when the place is known', () => {
    expect(describeFailure(failure('missing')).text).toContain('Jos sinulla on varmuuskopio, sulje sovellus');
    expect(describeFailure(failure('missing', { path: '' })).text).not.toContain('varmuuskopio');
    expect(describeFailure(failure('failed')).text).not.toContain('varmuuskopio');
  });
});

describe('describeCrash', () => {
  it('asks to open the app again, and offers no new start: the database is already open', () => {
    expect(describeCrash('x is not a function')).toEqual({
      title: 'Sovellusta ei voitu käynnistää.',
      text: 'Sulje sovellus ja avaa se uudelleen.\nSyy: x is not a function',
      actions: [],
    });
    expect(describeCrash('').text).toBe('Sulje sovellus ja avaa se uudelleen.');
  });
});

describe('openGuide', () => {
  it("opens the guide's address, and tells only when that fails", async () => {
    const log: string[] = [];
    await openGuide({ open: async (url) => void log.push(url), failed: () => log.push('failed') });
    expect(log).toEqual([GUIDE_URL]);
    await openGuide({ open: () => Promise.reject(new Error('no browser')), failed: () => log.push('failed') });
    expect(log).toEqual([GUIDE_URL, 'failed']);
  });
});

describe('createChooser', () => {
  function setup() {
    const log: string[] = [];
    const answers: ((ok: boolean) => void)[] = [];
    const choose = createChooser({
      ask: (q) => {
        log.push(q);
        return new Promise((resolve) => answers.push(resolve));
      },
      setBusy: (busy) => log.push(busy ? 'busy' : 'free'),
      onChoice: (choice) => log.push(choice),
    });
    return { log, answers, choose };
  }
  const QUESTION = 'Aloitetaanko alusta? Sovellus luo uuden tyhjän tietokannan.';

  it('starts at once when nothing needs to be asked, and only once', async () => {
    const t = setup();
    await Promise.all([t.choose('normal'), t.choose('normal'), t.choose('restore')]);
    expect(t.log).toEqual(['busy', 'normal']);
  });

  it('a double click on a fresh start asks once and starts once', async () => {
    const t = setup();
    const clicks = [t.choose('fresh'), t.choose('fresh')];
    expect(t.log).toEqual(['busy', QUESTION]);
    t.answers[0]!(true);
    await Promise.all(clicks);
    await t.choose('fresh');
    expect(t.log).toEqual(['busy', QUESTION, 'fresh']);
  });

  it('the choices work again after a refusal', async () => {
    const t = setup();
    const click = t.choose('fresh');
    t.answers[0]!(false);
    await click;
    expect(t.log).toEqual(['busy', QUESTION, 'free']);
    await t.choose('normal');
    expect(t.log.slice(3)).toEqual(['busy', 'normal']);
  });
});

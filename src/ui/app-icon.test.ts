import { describe, expect, it } from 'vitest';
import source from '../../src-tauri/app-icon.svg?raw';
import tauriConf from '../../src-tauri/tauri.conf.json?raw';
import { ACCENTS } from '../domain/accents';
import { appIconUri } from './app-icon';

const DEFAULT_COLOR = '#1d4ed8';

describe('the desktop icons', () => {
  it('has exactly the files that the bundle uses', () => {
    const files = Object.keys(import.meta.glob('../../src-tauri/icons/**', { query: '?url' })).map((f) => f.replace('../../src-tauri/', ''));
    expect(files.sort()).toEqual([...JSON.parse(tauriConf).bundle.icon].sort());
  });
});

describe('appIconUri', () => {
  it('finds the background colour once in the source', () => {
    expect(source.split(DEFAULT_COLOR)).toHaveLength(2);
  });

  it.each(ACCENTS)('puts the chest on the accent $id, without the margin of the desktop icon', ({ light }) => {
    const uri = appIconUri(light);
    expect(uri).toMatch(/^data:image\/svg\+xml,[^<>"# ]+$/);
    const svg = decodeURIComponent(uri.slice(uri.indexOf(',') + 1));
    expect(svg).toContain('viewBox="100 100 824 824"');
    expect(svg).toContain(`<rect x="100" y="100" width="824" height="824" rx="185" fill="${light}"/>`);
    expect(svg.includes(DEFAULT_COLOR)).toBe(light === DEFAULT_COLOR);
  });
});

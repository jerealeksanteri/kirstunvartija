import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('printing on macOS', () => {
  it('is allowed: Tauri replaces window.print with a command of its own', () => {
    const capability = JSON.parse(readFileSync('src-tauri/capabilities/default.json', 'latin1')) as { permissions: unknown[] };
    expect(capability.permissions).toContain('core:webview:allow-print');
  });

  it('has page margins in the stylesheet: Tauri sets those of the paper to 0', () => {
    expect(readFileSync('src/styles/print.css', 'latin1')).toMatch(/@page\s*\{\s*margin:\s*15mm/);
  });
});

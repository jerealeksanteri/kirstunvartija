/**
 * Browser vs. desktop (Tauri) differences, in one place.
 *
 * In the desktop app, <a download> and target="_blank" do nothing, so files go
 * through a native save dialog and links open in the system browser. The Tauri
 * modules are imported lazily, so the web build never loads them.
 */

export const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export interface SaveOptions {
  /** Suggested file name, e.g. "qr-pikkujoulut-15e.png". */
  readonly fileName: string;
  /** Shown in the save dialog's file-type filter, e.g. { name: 'PNG-kuva', extensions: ['png'] }. */
  readonly filter: { readonly name: string; readonly extensions: string[] };
}

/** Saves a file. Resolves false when the user cancels the save dialog. */
export async function saveFile(data: Uint8Array | string, opts: SaveOptions): Promise<boolean> {
  if (!isDesktop) {
    const blob = new Blob([typeof data === 'string' ? data : new Uint8Array(data)]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = opts.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  const [{ save }, fs] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs')]);
  const path = await save({ defaultPath: opts.fileName, filters: [{ name: opts.filter.name, extensions: [...opts.filter.extensions] }] });
  if (!path) return false;
  if (typeof data === 'string') await fs.writeTextFile(path, data);
  else await fs.writeFile(path, data);
  return true;
}

/** Opens a web link in a new browser tab (web) or the system browser (desktop). */
export async function openExternal(url: string): Promise<void> {
  if (!isDesktop) {
    window.open(url, '_blank', 'noopener');
    return;
  }
  const { openUrl } = await import('@tauri-apps/plugin-opener');
  await openUrl(url);
}

/** "data:image/png;base64,…" → bytes */
export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

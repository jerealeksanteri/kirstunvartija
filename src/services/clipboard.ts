/** Copies text to the clipboard. Falls back to execCommand when the async API is blocked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return legacyCopy(text);
  }
}

/**
 * Copies formatted content: e-mail clients (Gmail, Outlook) paste the HTML,
 * plain-text targets (chat apps, plain editors) get `plain`.
 */
export async function copyRich(html: string, plain: string): Promise<boolean> {
  try {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) throw new Error('unsupported');
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' }),
      }),
    ]);
    return true;
  } catch {
    return legacyRichCopy(html) || (await copyText(plain));
  }
}

function legacyCopy(text: string): boolean {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.append(ta);
  ta.select();
  const ok = execCopy();
  ta.remove();
  return ok;
}

/** Selects rendered HTML off-screen and copies the selection, which keeps formatting. */
function legacyRichCopy(html: string): boolean {
  const host = document.createElement('div');
  host.innerHTML = html;
  host.style.cssText = 'position:fixed;top:0;left:-10000px;background:#fff';
  document.body.append(host);
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(host);
  selection?.removeAllRanges();
  selection?.addRange(range);
  const ok = execCopy();
  selection?.removeAllRanges();
  host.remove();
  return ok;
}

function execCopy(): boolean {
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  }
}

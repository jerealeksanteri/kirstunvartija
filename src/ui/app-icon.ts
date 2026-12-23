import source from '../../src-tauri/app-icon.svg?raw';

/**
 * The app icon on the given background, as a data URI. The drawing is the source of the desktop icons:
 * `#1d4ed8` is its background, and the wider viewBox leaves the margin that macOS expects. The app needs no margin.
 */
export function appIconUri(color: string): string {
  const svg = source
    .replace('viewBox="0 0 1024 1024"', 'viewBox="100 100 824 824"')
    .replace('#1d4ed8', color);
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

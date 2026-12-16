import qrcode from 'qrcode-generator';

type QR = ReturnType<typeof qrcode>;

function encode(text: string): QR {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q;
}

/** Scalable SVG markup for on-screen preview. */
export function qrSvg(text: string): string {
  return encode(text).createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

/** High-resolution PNG (white background, 4-module quiet zone) for posters and slides. */
export function qrPngDataUrl(text: string, cell = 16, margin = 4): string {
  const q = encode(text);
  const n = q.getModuleCount();
  const size = (n + margin * 2) * cell;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Canvas 2D context unavailable');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#000';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (q.isDark(r, c)) g.fillRect((c + margin) * cell, (r + margin) * cell, cell, cell);
    }
  }
  return canvas.toDataURL('image/png');
}

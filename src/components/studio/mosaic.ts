/**
 * Pixel-mosaic transition for the desk drawing (no dependencies).
 *
 * The colour layer of the live SVG is snapshotted to an image, averaged down to a coarse grid of blocks,
 * and drawn back either as a random tile reveal (line → mosaic) or at a shrinking block size (mosaic → render).
 */

/** Snapshot the colour layer of the desk SVG at its current on-screen size. */
export async function snapshotRender(svg: SVGSVGElement): Promise<HTMLImageElement | null> {
  const w = svg.clientWidth, h = svg.clientHeight;
  if (!w || !h) return null;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));
  const art = clone.querySelector('[data-art]');
  if (!art) return null;
  // Keep only the drawing: drop labels, highlight, hit areas and every other layer.
  for (let n: Element = art; n !== clone && n.parentElement; n = n.parentElement) {
    const keep = n;
    [...n.parentElement.children].forEach((s) => s !== keep && s.tagName.toLowerCase() !== 'defs' && s.remove());
  }
  art.querySelectorAll('[data-layer]').forEach((g) => {
    const layer = g.getAttribute('data-layer');
    if (layer === 'render') g.setAttribute('opacity', '1');
    else if (layer === 'edges') g.setAttribute('opacity', '0.42');
    else g.remove();
    g.removeAttribute('visibility');
  });
  // No hover lift or pointer lean in the snapshot.
  clone.querySelectorAll<SVGGElement>('[data-lift]').forEach((g) => g.removeAttribute('style'));
  clone.querySelectorAll('g[transform^="translate("]').forEach((g) => {
    if (!g.closest('[data-layer]')) g.removeAttribute('transform');
  });
  const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  const img = new Image();
  img.src = src;
  try {
    await img.decode();
  } catch {
    return null;
  }
  return img;
}

export type MosaicGrid = { cols: number; rows: number; block: number; px: Uint8ClampedArray; order: number[] };

/** Average the snapshot into blocks of `block` CSS pixels; `order` is a fixed shuffle of the visible blocks. */
export function makeGrid(img: CanvasImageSource, w: number, h: number, block: number): MosaicGrid | null {
  const cols = Math.ceil(w / block), rows = Math.ceil(h / block);
  const c = document.createElement('canvas');
  c.width = cols;
  c.height = rows;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, cols, rows);
  const px = ctx.getImageData(0, 0, cols, rows).data;
  const order: number[] = [];
  for (let i = 0; i < cols * rows; i++) if (px[i * 4 + 3] > 10) order.push(i);
  // Deterministic shuffle, so the reveal and its reverse use the same order.
  let seed = 7;
  for (let i = order.length - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { cols, rows, block, px, order };
}

/**
 * Line → mosaic at `f` (0–1). Each block fades in from its own moment in the shuffled order,
 * and stays slightly see-through so the line drawing shows under it until the mosaic resolves.
 */
export function drawTiles(ctx: CanvasRenderingContext2D, g: MosaicGrid, f: number, dpr: number) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const t = Math.min(1, Math.max(0, f));
  const n = g.order.length;
  const b = g.block * dpr;
  for (let k = 0; k < n; k++) {
    const a = Math.min(1, Math.max(0, (t - (k / n) * 0.6) / 0.4));
    if (a <= 0) continue;
    const i = g.order[k];
    const o = i * 4;
    ctx.fillStyle = `rgba(${g.px[o]},${g.px[o + 1]},${g.px[o + 2]},${((g.px[o + 3] / 255) * a * 0.88).toFixed(3)})`;
    ctx.fillRect((i % g.cols) * b, Math.floor(i / g.cols) * b, Math.ceil(b), Math.ceil(b));
  }
}

/** Mosaic → render: draw the snapshot pixelated at `block` CSS pixels (1 = sharp). */
export function drawPixelated(ctx: CanvasRenderingContext2D, img: CanvasImageSource, w: number, h: number, block: number, dpr: number) {
  const cvs = ctx.canvas;
  ctx.clearRect(0, 0, cvs.width, cvs.height);
  if (block <= 1.05) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, 0, 0, cvs.width, cvs.height);
    return;
  }
  const cols = Math.max(1, Math.ceil(w / block)), rows = Math.max(1, Math.ceil(h / block));
  const tmp = document.createElement('canvas');
  tmp.width = cols;
  tmp.height = rows;
  const t = tmp.getContext('2d');
  if (!t) return;
  t.imageSmoothingEnabled = true;
  t.drawImage(img, 0, 0, cols, rows);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0, cols, rows, 0, 0, cols * block * dpr, rows * block * dpr);
}

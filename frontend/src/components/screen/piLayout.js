// Where the bricks sit on the screen at the chart table: 12 x 8 cells over
// 1024 x 600 pixels, with a strip at the bottom. Same numbers as brikker.py on the Pi.
export const W = 1024, H = 600, STRIP = 16;
const COLS = 12, ROWS = 8;

/** The brick's place in pixels, without the gap around it. */
export function box({ x, y, w, h }) {
  const px = i => Math.round(W * i / COLS), py = i => Math.round((H - STRIP) * i / ROWS);
  return { x: px(x) + 2, y: py(y) + 2, w: px(x + w) - px(x) - 4, h: py(y + h) - py(y) - 4 };
}

/**
 * Gives every brick its cell. A Pi that doesn't send x and y sends the bricks
 * sorted by row and column, so each belongs in the first free place it fits.
 * That is exact for a screen without holes. Bricks with no room are left out.
 */
export function place(bricks) {
  if (bricks.every(b => Number.isInteger(b.x) && Number.isInteger(b.y))) return bricks;
  const taken = new Set(), out = [];
  for (const b of bricks) {
    if (!(b.w > 0 && b.h > 0 && b.w <= COLS && b.h <= ROWS)) continue;
    const cells = (x, y) => Array.from({ length: b.w * b.h }, (_, i) => (y + Math.floor(i / b.w)) * COLS + x + (i % b.w));
    let spot = null;
    for (let i = 0; i < COLS * ROWS && !spot; i++) {
      const x = i % COLS, y = Math.floor(i / COLS);
      if (x + b.w <= COLS && y + b.h <= ROWS && cells(x, y).every(c => !taken.has(c))) spot = { x, y };
    }
    if (!spot) continue;
    cells(spot.x, spot.y).forEach(c => taken.add(c));
    out.push({ ...b, ...spot });
  }
  return out;
}

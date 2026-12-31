// Draws a screen the way the Raspberry Pi at the chart table does, pixel for
// pixel where a browser allows it: 1024 x 600, same grid, colours, font and
// sizes. It is a port of compose() and draw() in the Pi's brikker.py, so keep
// the numbers in step with that file. The colours are the Pi's own and don't
// follow the app's themes. The few fixed words are the Pi's too, which only
// speaks Norwegian.
import regular from '../../assets/pi/DejaVuSans.woff2';
import bold from '../../assets/pi/DejaVuSans-Bold.woff2';
import { box, W, H, STRIP } from './piLayout';

const BG = '#0c1c2c', CARD = '#17324a', SOFT = '#c3d3df', PALE = '#bfe3ee';
const TONE = { '': 'white', amber: '#ffb000', red: '#ff7a6b' };
const ASCENT = 0.928, MIDDLE = 0.346; // DejaVu Sans: ascender, and baseline below the middle, per pixel of size

let fonts;
export function loadFonts() {
  fonts ??= Promise.all([[regular, '400'], [bold, '700']].map(([url, weight]) => new FontFace('Pi Sans', `url(${url})`, { weight }).load()
    .then(f => document.fonts.add(f)))).catch(() => { fonts = undefined; });
  return fonts;
}

// Python rounds halves to the even number
const round = v => (Math.abs(v % 1) === 0.5 ? 2 * Math.round(v / 2) : Math.round(v));
const fontOf = (size, strong) => `${strong ? 700 : 400} ${size}px "Pi Sans", "DejaVu Sans", sans-serif`;
const comma = (v, n) => v.toFixed(n).replace('.', ',').replace('-', '−');

function pen(c) {
  const measure = (text, size, strong = true) => { c.font = fontOf(size, strong); return c.measureText(text).width; };
  return {
    measure,
    // anchor: l/m/r, then a (top), m (middle) or s (baseline), as in Pillow
    text(x, y, text, size, { fill = 'white', strong = true, anchor = 'lm', stroke } = {}) {
      c.font = fontOf(size, strong);
      c.textAlign = { l: 'left', m: 'center', r: 'right' }[anchor[0]];
      c.textBaseline = 'alphabetic';
      const base = y + { a: ASCENT, m: MIDDLE, s: 0 }[anchor[1]] * size;
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeText(text, x, base); }
      c.fillStyle = fill;
      c.fillText(text, x, base);
    },
    fit(text, size, strong, width) {
      if (measure(text, size, strong) <= width) return text;
      let t = text;
      while (t && measure(`${t}…`, size, strong) > width) t = t.slice(0, -1);
      return `${t.trimEnd()}…`;
    },
    rect(x0, y0, x1, y1, fill) { c.fillStyle = fill; c.fillRect(x0, y0, x1 - x0, y1 - y0); },
    line(points, stroke, width) {
      c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.strokeStyle = stroke; c.lineWidth = width; c.lineJoin = 'round'; c.stroke();
    },
    shape(points, { fill, stroke, width }) {
      c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
    },
    circle(x, y, r, fill, stroke, width = 1) {
      c.beginPath(); c.arc(x, y, r - width / 2, 0, 2 * Math.PI);
      c.fillStyle = fill; c.fill(); c.strokeStyle = stroke; c.lineWidth = width; c.stroke();
    },
  };
}

function rotate(points, cx, cy, degrees) {
  const a = degrees * Math.PI / 180;
  return points.map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]);
}

function wrap(p, text, size, width) {
  return text.split('\n').flatMap(paragraph => {
    const lines = [];
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && p.measure(`${line} ${word}`, size) > width) { lines.push(line); line = word; } else line = `${line} ${word}`.trim();
    }
    return [...lines, line];
  });
}

const DRAW = {
  text(p, [, , text], w, h, top, ls) {
    const size = Math.max(14, ls);
    p.text(w / 2, (top + h) / 2, p.fit(text, size, false, w - 16), size, { strong: false, anchor: 'mm' });
  },
  num(p, [, , value, unit, note, tone], w, h, top, ls) {
    const small = Math.max(12, round(ls * 0.82));
    const room = w - 18 - (note ? p.measure(note, small, false) + 8 : 0);
    const width = s => p.measure(value, s) + (unit ? p.measure(unit, round(s * 0.52), false) + s * 0.18 : 0);
    let size = round((h - top) * 0.86);
    while (size > 14 && width(size) > room) size -= 1;
    const base = h - Math.max(9, round((h - top - size * 0.74) / 2));
    p.text(9, base, value, size, { fill: TONE[tone], anchor: 'ls' });
    p.text(9 + p.measure(value, size) + size * 0.18, base, unit, round(size * 0.52), { fill: SOFT, strong: false, anchor: 'ls' });
    if (note) p.text(w - 9, base, note, small, { fill: tone === 'amber' ? TONE.amber : SOFT, strong: false, anchor: 'rs' });
  },
  list(p, [, , rows], w, h, top, ls) {
    const step = ls + 11;
    rows.slice(0, Math.floor((h - top) / step)).forEach(([name, value], i) => {
      const y = top + step * (i + 0.5);
      p.text(9, y, p.fit(name, ls + 1, true, w - 30 - p.measure(value, ls + 1, false)), ls + 1);
      p.text(w - 9, y, value, ls + 1, { fill: SOFT, strong: false, anchor: 'rm' });
    });
  },
  rose(p, [, , angle, speed], w, h, top) {
    const r = Math.min(w, h - top) / 2 - 8, cx = w / 2, cy = (top + h) / 2;
    p.circle(cx, cy, r, BG, PALE, 3);
    for (let a = 0; a < 360; a += 30) p.line(rotate([[0, -r + 4], [0, -r + (a % 90 ? 10 : 16)]], cx, cy, a), 'white', 2);
    p.shape(rotate([[-r * 0.16, -r + 3], [r * 0.16, -r + 3], [0, -r * 0.58]], cx, cy, angle), { fill: '#ffd400' });
    p.shape([[0, -1.6], [0.6, -0.2], [0.5, 1.1], [-0.5, 1.1], [-0.6, -0.2]].map(([x, y]) => [cx + x * r * 0.3, cy + y * r * 0.3]), { stroke: PALE, width: 2 });
    p.text(cx, cy + r * 0.02, speed, round(r * 0.32), { anchor: 'mm', stroke: BG });
    p.text(cx, cy + r * 0.62, 'm/s', Math.max(12, round(r * 0.15)), { fill: SOFT, strong: false, anchor: 'mm' });
  },
  line(p, [, , points, unit, digits, allTicks], w, h, top, ls) {
    const size = Math.max(12, round(ls * 0.8));
    const values = points.map(q => q[1]), lo = Math.min(...values), hi = Math.max(...values);
    const x0 = 9, y0 = top + 6, y1 = h - (h > 110 ? 24 : 6);
    const label = v => `${comma(v, digits)} ${unit}`;
    const x1 = w - 9 - (digits === null ? 0 : Math.max(p.measure(label(hi), size, false), p.measure(label(lo), size, false)) + 8);
    const pad = Math.max((hi - lo) * 0.08, digits === 1 ? 0.25 : 1);
    const X = x => x0 + Math.max(0, x) / 100 * (x1 - x0);
    const Y = v => y1 - (v - lo + pad) / (hi - lo + 2 * pad) * (y1 - y0);
    const ticks = (x1 - x0) / 4 < p.measure('00:00', size, false) + 12 ? allTicks.slice(1, 2) : allTicks;
    if (h > 110) {
      ticks.forEach(([x, name]) => {
        p.line([[X(x), y0], [X(x), y1]], '#2c4a62', 1);
        p.text(X(x), h - 12, name, size, { fill: SOFT, strong: false, anchor: 'mm' });
      });
    }
    // A gap in the measurements must look like a gap
    let run = [];
    points.forEach(([x, v], i) => {
      if (i && x - points[i - 1][0] > 3) { if (run.length > 1) p.line(run, PALE, 3); run = []; }
      run.push([X(x), Y(v)]);
    });
    if (run.length > 1) p.line(run, PALE, 3);
    if (digits !== null) {
      p.text(w - 9, Y(hi), label(hi), size, { strong: false, anchor: 'rm' });
      if (Y(lo) - Y(hi) > 18) p.text(w - 9, Y(lo), label(lo), size, { strong: false, anchor: 'rm' });
    }
  },
  bars(p, [, , all], w, h, top, ls) {
    const n = Math.max(1, Math.min(all.length, Math.floor((w - 14) / 27)));
    const rows = all.slice(0, n), step = (w - 14) / n, tight = step < 36;
    const small = tight ? 13 : 15, arrows = h > 170;
    const y0 = top + 20, y1 = h - 22 - (arrows ? 28 : 0);
    const most = Math.max(12, ...rows.map(r => Math.max(r[1], r[2])));
    const Y = v => y1 - v / most * (y1 - y0);
    if (arrows) p.text(w - 9, 6 + ls / 2, 'smal søyle: vindkast', small, { fill: SOFT, strong: false, anchor: 'rm' });
    rows.forEach(([hour, wind, gust, from], i) => {
      const x = 7 + step * i, bw = step - 5, mid = x + bw / 2;
      const colour = wind >= 14 ? '#ff7a6b' : wind >= 11 ? '#ff9d3b' : wind >= 8 ? '#ffd400' : PALE;
      if (arrows && gust > wind) p.rect(x + bw * 0.3, Y(gust), x + bw * 0.7, y1, '#4d7590');
      p.rect(x, Math.min(Y(wind), y1 - 2), x + bw, y1 + 1, colour);
      p.text(mid, Y(Math.max(wind, arrows ? gust : 0)) - 9, String(wind), tight ? 15 : 18, { anchor: 'mm' });
      if (arrows) p.shape(rotate([[0, -11], [7, 2], [2, 1], [2, 11], [-2, 11], [-2, 1], [-7, 2]], mid, y1 + 15, from + 180), { fill: PALE });
      if (step > 32 || i % 2 === 0) p.text(mid, h - 12, hour, small, { fill: SOFT, strong: false, anchor: 'mm' });
    });
  },
};

function drawBrick(p, s, w, h) {
  if (s[0] === 'alert') {
    const size = Math.min(28, round(h * 0.4));
    p.rect(0, 0, w, h, s[2]);
    p.text(14, h / 2, p.fit(s[1], size, true, w - 28), size, { fill: s[3] });
    return;
  }
  if (s[0] === 'note') {
    p.rect(0, 0, w, h, '#ffe57a');
    let size = 30;
    while (size > 12 && wrap(p, s[1], size, w - 20).length * size * 1.25 > h - 14) size -= 2;
    wrap(p, s[1], size, w - 20).forEach((l, i) => p.text(10, 8 + i * size * 1.25, l, size, { fill: 'black', anchor: 'la' }));
    return;
  }
  p.rect(0, 0, w, h, CARD);
  const ls = Math.max(15, Math.min(20, round(Math.min(h * 0.2, w * 0.09))));
  p.text(9, 6 + ls / 2, p.fit(s[1], ls, false, w - 14), ls, { fill: SOFT, strong: false });
  DRAW[s[0]]?.(p, s, w, h, ls + 12, ls);
}

// The Pi sends its maps upright, for phones, with the boat in the middle and
// the same scale as on board. The boat's own cut is put together from that:
// the bars at the top, the middle of the chart, the line at the bottom.
const HEAD = 60, FOOT = 30, CLOCK = 130;

function mapCut(img, w, h, n) {
  const k = Math.max(1, 600 / w, 330 / h), cw = round(w * k), ch = round(h * k);
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = iw; canvas.height = ih;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0);
  // The chart is faded, so no pixel at its edge is dark. The bars all are, in at least one channel.
  const bar = y => Math.min(...c.getImageData(4, y, 1, 1).data.slice(0, 3)) < 85;
  let head = HEAD;
  if (bar(head + 17) && Math.max(...c.getImageData(4, head + 17, 1, 1).data.slice(0, 3)) > 120) head += 34; // danger warning
  if (bar(head + 15)) head += 30;                                                                          // old or missing data
  canvas.width = cw; canvas.height = ch;
  const scale = Math.max(1, cw / iw, ch / ih), sw = cw / scale, sh = ch / scale;
  c.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, cw, ch);
  // Left part, then right part, so the clock and the credits end at the edge whatever the width
  const band = (sy, height, dy, right) => {
    c.drawImage(img, 2, sy, 1, height, 0, dy, cw, height);
    const left = Math.min(cw, iw) - right;
    c.drawImage(img, 0, sy, left, height, 0, dy, left, height);
    c.drawImage(img, iw - right, sy, right, height, cw - right, dy, right, height);
  };
  band(0, head, 0, CLOCK);
  band(ih - FOOT, FOOT, ch - FOOT, 390);
  if (n === 1) c.drawImage(img, iw - 262, ih - 92, 255, 57, cw - 262, ch - 92, 255, 57); // what the arrows mean
  return canvas;
}

/**
 * @param {CanvasRenderingContext2D} c  scaled so that 1024 x 600 fills the canvas
 * @param {{name, bricks}} screen       bricks with x, y, w, h and s
 * @param {{index, count}} place        which dot is lit
 * @param {(n:number) => HTMLImageElement|undefined} mapImage
 * @param {number} picked               the map shown where the Pi switches between them
 */
export function drawScreen(c, screen, { index, count }, mapImage, picked, noMap) {
  const p = pen(c);
  c.imageSmoothingQuality = 'high';
  p.rect(0, 0, W, H, BG);
  for (const b of screen.bricks) {
    const { x, y, w, h } = box(b);
    c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.translate(x, y);
    if (b.s[0] === 'map') {
      const n = b.s[1] ?? picked, img = mapImage(n);
      if (img) c.drawImage(mapCut(img, w, h, n), 0, 0, w, h);
      else { p.rect(0, 0, w, h, CARD); p.text(w / 2, h / 2, noMap, Math.max(14, Math.min(28, Math.floor(w / 22))), { anchor: 'mm' }); }
    } else drawBrick(p, b.s, w, h);
    c.restore();
  }
  if (!screen.bricks.length) p.text(W / 2, H / 2, 'Ingen brikker på denne skjermen', 26, { fill: SOFT, anchor: 'mm' });
  const y = H - STRIP / 2;
  for (let j = 0; j < (count > 1 ? count : 0); j++) p.circle(W / 2 + (j - (count - 1) / 2) * 18 + 0.5, y + 0.5, 4.5, j === index ? 'white' : BG, SOFT);
  p.text(8, y, screen.name, 12, { fill: SOFT, strong: false });
  p.text(W - 8, y, 'Ikke til navigasjon', 12, { fill: SOFT, strong: false, anchor: 'rm' });
}

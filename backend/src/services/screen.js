// What the Raspberry Pi at the chart table sends: the same screens and bricks it
// draws itself. Each brick is a short list, `s`, whose first word says what kind
// it is. Anything that does not have the expected shape is refused, so the page
// never has to guess.
const MAX_AHEAD = 5 * 60 * 1000;
const EARLIEST = Date.UTC(2020, 0, 1); // a Pi without a clock
const MAX_MAP = 700 * 1024;

// Postgres refuses NUL and half surrogate pairs in jsonb
const str = max => v => typeof v === 'string' && v.length <= max && !v.includes('\0') && v.isWellFormed();
const num = v => typeof v === 'number' && Number.isFinite(v);
const listOf = (max, ok) => v => Array.isArray(v) && v.length <= max && v.every(ok);
const tuple = (...oks) => v => Array.isArray(v) && v.length === oks.length && oks.every((ok, i) => ok(v[i]));
const orNull = ok => v => v === null || ok(v);
const oneOf = (...vs) => v => vs.includes(v);

const KINDS = {
  num: [str(60), str(40), str(20), str(60), oneOf('', 'amber', 'red')],     // label, value, unit, note, tone
  text: [str(60), str(120)],
  alert: [str(1000), str(10), str(10)],                                     // text, background, ink
  note: [str(200)],
  map: [orNull(oneOf(0, 1, 2))],                                            // null = you choose
  rose: [str(60), num, str(10)],                                            // label, wind angle, speed
  list: [str(60), listOf(20, tuple(str(60), str(20)))],
  line: [str(80), v => listOf(400, tuple(num, num))(v) && v.length > 0, str(10), orNull(num), listOf(6, tuple(num, str(8)))],
  bars: [str(60), listOf(24, tuple(str(4), num, num, num))],                // hour, wind, gust, direction
};

// The place in the Pi's 12 x 8 grid. A Pi that hasn't been updated leaves it out.
const cell = max => v => v === undefined || (Number.isInteger(v) && v >= 0 && v < max);

function goodBrick(b) {
  if (!b || typeof b !== 'object' || !str(20)(b.k) || !Number.isInteger(b.w) || !Number.isInteger(b.h) || !Array.isArray(b.s)) return false;
  if (!cell(12)(b.x) || !cell(8)(b.y)) return false;
  const [kind, ...rest] = b.s;
  return Object.hasOwn(KINDS, kind) && tuple(...KINDS[kind])(rest);
}

function parseMaps(maps) {
  if (!Array.isArray(maps) || maps.length !== 3) return null;
  const out = maps.map(m => (typeof m === 'string' && m.length <= MAX_MAP * 1.4 ? Buffer.from(m, 'base64') : null));
  // FF D8 FF is how every JPEG starts
  return out.every(b => b && b.length > 100 && b.length <= MAX_MAP && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) ? out : null;
}

function parseScreen(body, now = Date.now()) {
  const at = Date.parse(body?.takenAt);
  if (!Number.isFinite(at) || at < EARLIEST || at > now + MAX_AHEAD) return { error: 'Bad time' };
  const { screens } = body;
  if (!Array.isArray(screens) || !screens.length || screens.length > 12) return { error: 'Bad screens' };
  for (const s of screens) {
    if (!s || !str(40)(s.navn) || !Array.isArray(s.brikker) || s.brikker.length > 96 || !s.brikker.every(goodBrick)) return { error: 'Bad screens' };
  }
  let maps = null;
  if (body.maps != null) {
    maps = parseMaps(body.maps);
    if (!maps) return { error: 'Bad maps' };
  }
  return {
    takenAt: new Date(at).toISOString(),
    data: { underWay: body.underWay === true, screens: screens.map(({ navn, brikker }) => ({ navn, brikker: brikker.map(({ k, x, y, w, h, s }) => ({ k, x, y, w, h, s })) })) },
    maps,
  };
}

module.exports = { parseScreen };

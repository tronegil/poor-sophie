// What the boat may send: Signal K paths with the range a real value can have,
// in SI units (m/s, radians, kelvin, 0–1). Anything else is dropped, so one
// faulty sensor never costs us the rest of a reading.
const ANGLE = [-2 * Math.PI, 2 * Math.PI];
const ID = '[A-Za-z0-9_-]{1,40}';

const NUMBERS = [
  ['navigation\\.(speedOverGround|speedThroughWater)', [0, 50]],
  ['navigation\\.(courseOverGroundTrue|headingMagnetic)', ANGLE],
  ['environment\\.depth\\.belowTransducer', [0, 2000]],
  ['environment\\.water\\.temperature', [260, 320]],
  ['environment\\.wind\\.(speedApparent|speedTrue)', [0, 100]],
  ['environment\\.wind\\.(angleApparent|angleTrueWater|directionTrue)', ANGLE],
  [`electrical\\.batteries\\.${ID}\\.voltage`, [0, 100]],
  [`electrical\\.batteries\\.${ID}\\.current`, [-2000, 2000]],
  [`electrical\\.batteries\\.${ID}\\.capacity\\.stateOfCharge`, [0, 1]],
  [`electrical\\.solar\\.${ID}\\.panelPower`, [0, 20000]],
  [`tanks\\.${ID}\\.${ID}\\.currentLevel`, [0, 1]],
].map(([path, range]) => [new RegExp(`^${path}$`), range]);

// Cabin sensors such as RuuviTags. Venus OS publishes them as
// environment.venus.<id>.*, or under environment.inside.* when mapped there.
const INSIDE = `environment\\.(venus|inside)(\\.${ID})?`;
NUMBERS.push(
  [new RegExp(`^${INSIDE}\\.temperature$`), [220, 400]],
  [new RegExp(`^${INSIDE}\\.(humidity|relativeHumidity)$`), [0, 1]],
);
const SENSOR_NAME = new RegExp(`^${INSIDE}\\.name$`);

const POSITION = 'navigation.position';
// Our own names, set by the plugin on the boat (boat/signalk-poor-sophie)
const FLAGS = ['electrical.shorePower', 'navigation.underWay'];

const MAX_READINGS = 200;                    // per request
const MAX_VALUES = 100;                      // per reading
const MAX_AHEAD_MS = 5 * 60 * 1000;          // the boat's clock may run a little fast
const MAX_AGE_MS = 30 * 24 * 3600 * 1000;    // queued while the boat was offline

const isNumber = (v, [min, max]) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

/** The value to store, or undefined if the path is unknown or the value impossible. */
function cleanValue(path, value) {
  if (FLAGS.includes(path)) return typeof value === 'boolean' ? value : undefined;
  if (SENSOR_NAME.test(path)) return typeof value === 'string' && value.trim() ? value.trim().slice(0, 40) : undefined;
  if (path === POSITION) {
    const { latitude, longitude } = value ?? {};
    return isNumber(latitude, [-90, 90]) && isNumber(longitude, [-180, 180]) ? { latitude, longitude } : undefined;
  }
  const rule = NUMBERS.find(([re]) => re.test(path));
  return rule && isNumber(value, rule[1]) ? value : undefined;
}

/**
 * Validates `{ readings: [{ takenAt, values }] }`. Returns { error }, or the
 * clean readings plus the paths that were dropped, so the sender can log them.
 */
function parseReadings(body, now = Date.now()) {
  const list = body?.readings;
  if (!Array.isArray(list) || !list.length || list.length > MAX_READINGS) return { error: `1–${MAX_READINGS} readings are required` };
  const readings = [];
  const dropped = new Set();
  let rejected = 0;
  for (const r of list) {
    const at = typeof r?.takenAt === 'string' ? Date.parse(r.takenAt) : NaN;
    const entries = r?.values && typeof r.values === 'object' && !Array.isArray(r.values) ? Object.entries(r.values) : [];
    const timely = at <= now + MAX_AHEAD_MS && at >= now - MAX_AGE_MS; // false for NaN
    const data = {};
    for (const [path, value] of entries.slice(0, MAX_VALUES)) {
      const clean = cleanValue(path, value);
      if (clean === undefined) { if (dropped.size < 50) dropped.add(path.slice(0, 120)); } else data[path] = clean;
    }
    if (timely && Object.keys(data).length) readings.push({ takenAt: new Date(at).toISOString(), data });
    else rejected += 1;
  }
  return { readings, rejected, dropped: [...dropped] };
}

module.exports = { parseReadings };

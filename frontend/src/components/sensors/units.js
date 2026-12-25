// Signal K sends SI units; sailors read knots, degrees and percent. Every
// conversion for the sensor page lives here. Pure functions with no imports:
// tested from backend/test/sensorUnits.test.js. A missing value stays null,
// so a sensor that is off never shows up as 0.
const convert = fn => v => (typeof v === 'number' && Number.isFinite(v) ? fn(v) : null);

export const toKnots = convert(v => v * 1.94384);
export const toCelsius = convert(v => v - 273.15);
export const toPercent = convert(v => v * 100);
const toHectopascal = convert(v => v / 100);
const toDegrees = convert(v => (v * 180) / Math.PI);

/** Compass direction as a whole number of degrees, 0–359. */
export const toBearing = convert(v => ((Math.round(toDegrees(v)) % 360) + 360) % 360);

/** Wind angle off the bow: { deg: 0–180, side } with side null dead ahead or astern. */
export const toWindAngle = convert(v => {
  const deg = Math.round(toDegrees(v));
  const signed = ((((deg + 180) % 360) + 360) % 360) - 180; // −180…179, port negative
  const off = Math.abs(signed);
  return { deg: off, side: off === 0 || off === 180 ? null : signed < 0 ? 'port' : 'starboard' };
});

/** 59.0712 → { deg: 59, min: 4.272, hemi: 'N' }, rounded to three decimals of a minute. */
export function toDegMin(value, axis) {
  const thousandths = Math.round(Math.abs(value) * 60000);
  return {
    deg: Math.floor(thousandths / 60000),
    min: (thousandths % 60000) / 1000,
    hemi: axis === 'lat' ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'W' : 'E'),
  };
}

/** The ids in paths like `electrical.batteries.<id>.voltage`, sorted. */
const idsUnder = (data, prefix) => [...new Set(Object.keys(data).filter(k => k.startsWith(prefix)).map(k => k.slice(prefix.length).split('.')[0]))].sort();

export function batteries(data) {
  return idsUnder(data, 'electrical.batteries.').map(id => {
    const at = key => data[`electrical.batteries.${id}.${key}`] ?? null;
    return { id, percent: toPercent(at('capacity.stateOfCharge')), volts: at('voltage'), amps: at('current') };
  });
}

/** Watts from all solar panels together, or null when none report. */
export function solarWatts(data) {
  const watts = idsUnder(data, 'electrical.solar.').map(id => data[`electrical.solar.${id}.panelPower`]).filter(Number.isFinite);
  return watts.length ? watts.reduce((sum, w) => sum + w, 0) : null;
}

/** Temperature, humidity and pressure sensors inside the boat, one entry per sensor. */
export function cabinSensors(data) {
  const found = {};
  for (const path of Object.keys(data)) {
    const [, at, key] = path.match(/^(environment\.(?:venus|inside)(?:\.[^.]+)?)\.(temperature|humidity|relativeHumidity|pressure)$/) ?? [];
    if (!at) continue;
    const id = at.split('.')[2] ?? null;
    found[at] ??= { key: at, id, name: data[`${at}.name`] ?? null, celsius: null, humidity: null, hPa: null };
    if (key === 'temperature') found[at].celsius = toCelsius(data[path]);
    else if (key === 'pressure') found[at].hPa = toHectopascal(data[path]);
    else found[at].humidity = toPercent(data[path]);
  }
  return Object.values(found).sort((a, b) => a.key.localeCompare(b.key));
}

export function tanks(data) {
  return Object.keys(data).filter(k => k.startsWith('tanks.')).sort().map(k => {
    const [, type, id] = k.split('.');
    return { type, id, percent: toPercent(data[k]) };
  });
}

// The boat reports every 30 s under way and every 30 min in harbour
// and says which (boat/signalk-poor-sophie/lib/rhythm.js). Past these limits a few reports have gone missing.
const LATE_UNDER_WAY = 3 * 60 * 1000;
const LATE_IN_HARBOUR = 70 * 60 * 1000;

export function isLate(reading, now) {
  const limit = reading.data['navigation.underWay'] ? LATE_UNDER_WAY : LATE_IN_HARBOUR;
  return now - Date.parse(reading.taken_at) > limit;
}

/** Age as the arguments Intl.RelativeTimeFormat wants: [-12, 'minute']. */
export function age(takenAt, now) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(takenAt)) / 60000));
  if (minutes < 60) return [0 - minutes, 'minute']; // 0 − n, so now is 0 and not −0
  if (minutes < 48 * 60) return [-Math.floor(minutes / 60), 'hour'];
  return [-Math.floor(minutes / 1440), 'day'];
}

// Picks the values the dashboard shows out of Signal K, unconverted (SI units).
// The backend has the matching list in backend/src/services/sensors.js.
const SINGLE = [
  'navigation.speedOverGround', 'navigation.speedThroughWater',
  'navigation.courseOverGroundTrue', 'navigation.headingMagnetic',
  'environment.depth.belowTransducer', 'environment.water.temperature',
  'environment.wind.speedApparent', 'environment.wind.angleApparent',
  'environment.wind.speedTrue', 'environment.wind.angleTrueWater', 'environment.wind.directionTrue',
];

// Signal K keeps the last value of a sensor that has gone quiet. The Victron
// plugin repeats everything every 20 s and NMEA 2000 is faster, so a value
// older than this means the sensor is off.
const FRESH_MS = 2 * 60 * 1000;

const isObject = v => v !== null && typeof v === 'object';
const idsIn = tree => (isObject(tree) ? Object.keys(tree).filter(k => isObject(tree[k])) : []);

function collect(getSelfPath, now = Date.now()) {
  const read = path => {
    const node = getSelfPath(path);
    if (!isObject(node) || node.value == null) return undefined;
    return Math.abs(now - Date.parse(node.timestamp)) <= FRESH_MS ? node.value : undefined;
  };
  const values = {};
  const take = path => { const v = read(path); if (typeof v === 'number' && Number.isFinite(v)) values[path] = v; };

  SINGLE.forEach(take);

  const position = read('navigation.position');
  if (isObject(position) && Number.isFinite(position.latitude) && Number.isFinite(position.longitude)) {
    values['navigation.position'] = { latitude: position.latitude, longitude: position.longitude };
  }
  for (const id of idsIn(getSelfPath('electrical.batteries'))) {
    for (const key of ['voltage', 'current', 'capacity.stateOfCharge']) take(`electrical.batteries.${id}.${key}`);
  }
  for (const id of idsIn(getSelfPath('electrical.solar'))) take(`electrical.solar.${id}.panelPower`);
  for (const type of idsIn(getSelfPath('tanks'))) {
    for (const id of idsIn(getSelfPath(`tanks.${type}`))) take(`tanks.${type}.${id}.currentLevel`);
  }

  // Cabin temperature and humidity (RuuviTags and the like), with the sensor's name
  for (const base of ['environment.venus', 'environment.inside']) {
    for (const at of [base, ...idsIn(getSelfPath(base)).map(id => `${base}.${id}`)]) {
      const before = Object.keys(values).length;
      for (const key of ['temperature', 'humidity', 'relativeHumidity']) take(`${at}.${key}`);
      // The name is a setting, so it does not have to be fresh
      const name = getSelfPath(`${at}.name`)?.value;
      if (Object.keys(values).length > before && typeof name === 'string') values[`${at}.name`] = name;
    }
  }

  // Victron says where the AC comes from: grid, shore, genset, battery or
  // unknown. Without a Victron inverter there is no answer, and we send none.
  const sources = ['electrical.venus.acSource', ...idsIn(getSelfPath('electrical.inverters')).map(id => `electrical.inverters.${id}.acin.acSource`)]
    .map(read).filter(s => ['grid', 'shore', 'genset', 'battery'].includes(s));
  if (sources.length) values['electrical.shorePower'] = sources.some(s => s === 'grid' || s === 'shore');

  return values;
}

module.exports = { collect };

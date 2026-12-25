// The forecast on /monitor: weather from Yr (MET Norway), waves and current from
// BarentsWatch, with MET's ocean forecast where BarentsWatch has nothing.
const met = require('./met');
const barentswatch = require('./barentswatch');

const HOURS = [0, 6, 24];

/**
 * { steps: [{ hours, at, weather, seaTemperature, waves, current }], sources }.
 * One source being down never costs us the others.
 */
async function getForecast(lat, lon, now = Date.now()) {
  const times = HOURS.map(h => now + h * 3600e3);
  const nothing = times.map(() => null);
  const attempt = (what, promise) => promise.catch(err => { console.error(`Forecast: ${what} failed:`, err.message); return nothing; });
  const useBw = barentswatch.isConfigured();
  const [weather, ocean, bwWaves, bwCurrents] = await Promise.all([
    attempt('weather', met.getWeatherAt(lat, lon, times)),
    attempt('ocean', met.getOceanAt(lat, lon, times)),
    useBw ? attempt('BarentsWatch waves', barentswatch.getWaves(lat, lon, times)) : nothing,
    useBw ? attempt('BarentsWatch current', barentswatch.getCurrents(lat, lon, times)) : nothing,
  ]);

  // One source for the whole row, so the three numbers can be compared
  const pick = (own, fallback) => {
    if (own.some(Boolean)) return ['barentswatch', own];
    return fallback.some(Boolean) ? ['yr', fallback] : [null, nothing];
  };
  const [waveSource, waves] = pick(bwWaves, ocean.map(o => (o?.waveHeight == null ? null : { height: o.waveHeight, maxHeight: null, period: null })));
  const [currentSource, currents] = pick(bwCurrents, ocean.map(o => (o?.currentSpeed == null ? null : { speed: o.currentSpeed, towards: o.currentTowards })));

  return {
    steps: times.map((at, i) => ({
      hours: HOURS[i], at: new Date(at).toISOString(),
      weather: weather[i], seaTemperature: ocean[i]?.seaTemperature ?? null, waves: waves[i], current: currents[i],
    })),
    sources: { waves: waveSource, current: currentSource },
  };
}

module.exports = { getForecast };

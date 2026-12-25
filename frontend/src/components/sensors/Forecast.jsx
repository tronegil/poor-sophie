import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin } from 'lucide-react';
import PlaceSearch from '../passage/PlaceSearch';
import { useFormat } from '../../i18n/format';
import { toKnots } from './units';

// What each group on /monitor gets from the forecast. `get` reads one step.
// `optional` rows are left out when the source does not have them.
const ROWS = {
  power: [
    { key: 'clouds', unit: '%', digits: 0, get: s => s.weather?.clouds },
  ],
  environment: [
    { key: 'airTemperature', unit: '°C', get: s => s.weather?.airTemperature },
    { key: 'outsideHumidity', unit: '%', digits: 0, get: s => s.weather?.humidity },
  ],
  weather: [
    { key: 'wind', unit: 'kn', get: s => toKnots(s.weather?.windSpeed) },
    { key: 'gust', unit: 'kn', optional: true, get: s => toKnots(s.weather?.windGust) },
    { key: 'windFrom', unit: '°', digits: 0, get: s => s.weather?.windFrom },
    { key: 'rain', get: s => s.weather?.rain, unitKey: s => (s.weather?.rainHours === 6 ? 'perSixHours' : 'perHour') },
    { key: 'pressure', unit: 'hPa', digits: 0, get: s => s.weather?.pressure },
    { key: 'seaTemperature', unit: '°C', get: s => s.seaTemperature },
  ],
  sailing: [
    { key: 'waveHeight', unit: 'm', source: 'waves', get: s => s.waves?.height },
    { key: 'maxWaveHeight', unit: 'm', source: 'waves', optional: true, get: s => s.waves?.maxHeight },
    { key: 'wavePeriod', unit: 's', source: 'waves', optional: true, get: s => s.waves?.period },
    { key: 'currentSpeed', unit: 'kn', source: 'current', get: s => toKnots(s.current?.speed) },
    { key: 'currentTowards', unit: '°', digits: 0, source: 'current', get: s => s.current?.towards },
  ],
};
const NAMES = { yr: 'Yr (MET Norge)', barentswatch: 'BarentsWatch' };

/** One group's forecast: now, in 6 hours and in 24 hours. */
export function ForecastTable({ group, forecast, failed }) {
  const { t } = useTranslation();
  const { num, time } = useFormat();
  if (!forecast?.steps) {
    const why = failed ? 'failed' : forecast ? 'needsPlace' : 'loading';
    return <p className="text-sm text-ink-muted">{t(`monitor.forecast.${why}`)}</p>;
  }
  const { steps, sources } = forecast;
  const rows = ROWS[group].filter(r => !r.optional || steps.some(s => r.get(s) != null));
  const from = [...new Set(rows.map(r => (r.source ? sources[r.source] : 'yr')).filter(Boolean))].map(s => NAMES[s]);
  return (
    <>
      <table className="w-full table-fixed text-left">
        <thead>
          <tr>
            {steps.map(s => (
              <th key={s.hours} scope="col" className="pb-2 pr-2 align-top text-sm font-semibold text-ink">
                {s.hours ? t('monitor.forecast.inHours', { hours: s.hours }) : t('monitor.forecast.now')}
                <span className="data block text-xs font-normal text-ink-muted">{time(s.at)}</span>
              </th>
            ))}
          </tr>
        </thead>
        {rows.map(r => (
          <tbody key={r.key}>
            <tr><th scope="rowgroup" colSpan={steps.length} className="label-mono border-t border-line pt-2">{t(`monitor.forecast.${r.key}`)}</th></tr>
            <tr>
              {steps.map(s => {
                const value = r.get(s);
                return (
                  <td key={s.hours} className="data pb-2 pr-2 align-baseline text-ink">
                    {value == null
                      ? <span className="text-ink-muted"><span aria-hidden="true">–</span><span className="sr-only">{t('sensors.noData')}</span></span>
                      : <>{num(value, r.digits ?? 1)}<span className="ml-0.5 text-xs text-ink-muted">{r.unitKey ? t(`monitor.forecast.${r.unitKey(s)}`) : r.unit}</span></>}
                  </td>
                );
              })}
            </tr>
          </tbody>
        ))}
      </table>
      {group === 'power' && <p className="mt-1 text-sm text-ink-muted">{t('monitor.forecast.cloudsNote')}</p>}
      <p className="mt-2 text-xs text-ink-muted">{t('monitor.forecast.source', { from: from.join(', ') })}</p>
    </>
  );
}

/** Where the forecast is for. Asks for a place until the boat has sent a position. */
export function ForecastPlace({ forecast, place, onPick }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  if (!forecast) return null;
  if (forecast.from === 'boat') return <p className="flex items-center gap-1.5 text-sm text-ink-muted"><MapPin size={16} strokeWidth={1.75} aria-hidden="true" />{t('monitor.forecast.forBoat')}</p>;
  if (place && !editing) {
    return (
      <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-ink-muted">
        <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
        {t('monitor.forecast.forPlace', { place: place.name })}
        <button type="button" onClick={() => setEditing(true)} className="min-h-[44px] px-1 text-magenta hover:underline">{t('monitor.forecast.change')}</button>
      </p>
    );
  }
  return (
    <div className="max-w-sm">
      <p className="mb-2 text-sm text-ink-muted">{t('monitor.forecast.pick')}</p>
      <PlaceSearch autoFocus={editing} label={t('monitor.forecast.placeLabel')} onPick={p => { setEditing(false); onPick(p); }} onCancel={() => setEditing(false)} />
    </div>
  );
}

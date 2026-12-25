import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Radio, TriangleAlert } from 'lucide-react';
import api from '../api/client';
import ErrorBoundary from '../components/ErrorBoundary';
import ResultSection from '../components/passage/ResultSection';
import Reading, { ReadingGrid } from '../components/sensors/Reading';
import { age, batteries, cabinSensors, isLate, solarWatts, tanks, toBearing, toCelsius, toDegMin, toKnots, toWindAngle } from '../components/sensors/units';
import { numberLocale, useFormat } from '../i18n/format';

// Leaflet is heavy, and the numbers matter more than the map
const BoatMap = lazy(() => import('../components/sensors/BoatMap'));

const REFRESH_MS = 60 * 1000;

// Is the boat all right? The last reading it sent, most important first.
// The boat comes from the address, except on /monitor which passes it in.
export default function Sensors({ boatId: given }) {
  const { id } = useParams();
  const boatId = given ?? id;
  const { t } = useTranslation();
  const [boatName, setBoatName] = useState('');
  const [reading, setReading] = useState(undefined); // undefined = loading, null = nothing sent yet
  const [problem, setProblem] = useState(null);      // 'noAccess' | 'failed'
  const [now, setNow] = useState(Date.now());

  const load = useCallback(() => api.get(`/boats/${boatId}/sensors/latest`)
    .then(res => { setReading(res.data.reading); setProblem(null); })
    .catch(err => setProblem([403, 404].includes(err.response?.status) ? 'noAccess' : 'failed'))
    .finally(() => setNow(Date.now())), [boatId]);

  useEffect(() => {
    api.get(`/boats/${boatId}`).then(res => setBoatName(res.data.name)).catch(() => {});
  }, [boatId]);

  // Refresh while someone is looking; a hidden tab must not keep the database awake.
  useEffect(() => {
    load();
    const refresh = () => { if (!document.hidden) load(); };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [load]);

  return (
    <div className="max-w-3xl mx-auto">
      <Link to={`/boats/${boatId}`} className="inline-flex min-h-[44px] items-center text-sm text-magenta hover:underline">← {boatName || t('sensors.back')}</Link>
      <h1 className="text-3xl font-bold text-ink">{t('sensors.title')}</h1>

      {problem && <Notice icon={TriangleAlert} role="alert">{t(`sensors.${problem}`)}</Notice>}
      {reading === undefined && !problem && <p className="mt-4 text-ink-muted">{t('sensors.loading')}</p>}
      {reading === null && !problem && <Notice icon={Radio}><strong className="block">{t('sensors.emptyTitle')}</strong>{t('sensors.emptyText')}</Notice>}
      {reading && problem !== 'noAccess' && <Status reading={reading} now={now} />}
      {reading && problem !== 'noAccess' && <Readings data={reading.data} />}
    </div>
  );
}

function Notice({ icon: Icon, children, ...rest }) {
  return (
    <div className="mt-4 flex gap-3 rounded-md border border-line bg-shallow px-4 py-3 text-ink" {...rest}>
      <Icon size={20} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

function Status({ reading, now }) {
  const { t, i18n } = useTranslation();
  const locale = numberLocale(i18n.language);
  const [count, unit] = age(reading.taken_at, now);
  const heard = count === 0 ? t('sensors.heardNow') : t('sensors.lastHeard', { ago: new Intl.RelativeTimeFormat(locale).format(count, unit) });
  const at = new Date(reading.taken_at).toLocaleString(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const late = isLate(reading, now);
  return (
    <Notice icon={late ? TriangleAlert : Radio}>
      <strong className="block">{heard}</strong>
      <span className="data text-sm text-ink-muted">{at}</span>
      {late && <span className="block mt-1">{t('sensors.late')}</span>}
    </Notice>
  );
}

function Readings({ data }) {
  const { t } = useTranslation();
  const { num } = useFormat();
  const fmt = (v, digits = 1) => (v == null ? null : num(v, digits));
  const at = path => data[path] ?? null;

  const banks = batteries(data);
  const shore = at('electrical.shorePower');
  const position = at('navigation.position');
  const coordinate = (value, axis) => {
    const { deg, min, hemi } = toDegMin(value, axis);
    return `${deg}° ${num(min, 3)}′ ${t(`sensors.hemisphere.${hemi}`)}`;
  };
  const wind = (label, speed, angle) => {
    const a = toWindAngle(at(angle));
    return (
      <>
        <Reading label={t(`sensors.${label}Speed`)} value={fmt(toKnots(at(speed)))} unit={t('sensors.knots')} />
        <Reading label={t(`sensors.${label}Angle`)} value={a && num(a.deg, 0)} unit="°" note={a?.side && t(`sensors.${a.side}`)} />
      </>
    );
  };
  const bearing = path => fmt(toBearing(at(path)), 0);
  const levels = tanks(data);
  const cabin = cabinSensors(data);
  const sensorName = s => s.name ?? (s.id === 'refrigerator' ? t('sensors.fridge') : s.id ? t('sensors.sensorNamed', { id: s.id }) : t('sensors.inside'));

  return (
    <div className="mt-8">
      <ResultSection title={t('sensors.power')}>
        <div className="space-y-6">
          {(banks.length ? banks : [{ id: null, percent: null, volts: null, amps: null }]).map(b => (
            <div key={b.id ?? 'none'}>
              {banks.length > 1 && <h3 className="mb-2 font-semibold text-ink">{t('sensors.batteryNamed', { id: b.id })}</h3>}
              <ReadingGrid>
                <Reading label={t('sensors.battery')} value={fmt(b.percent, 0)} unit="%" />
                <Reading label={t('sensors.voltage')} value={fmt(b.volts, 2)} unit="V" />
                <Reading label={t('sensors.current')} value={fmt(b.amps)} unit="A" note={b.amps ? t(b.amps > 0 ? 'sensors.charging' : 'sensors.discharging') : null} />
              </ReadingGrid>
            </div>
          ))}
          <ReadingGrid>
            <Reading label={t('sensors.solar')} value={fmt(solarWatts(data), 0)} unit="W" />
            <Reading label={t('sensors.shorePower')} value={shore == null ? null : t(shore ? 'sensors.shoreOn' : 'sensors.shoreOff')} />
          </ReadingGrid>
        </div>
      </ResultSection>

      {cabin.length > 0 && (
        <ResultSection title={t('sensors.climate')}>
          <div className="space-y-5">
            {cabin.map(s => (
              <div key={s.key}>
                <h3 className="mb-2 font-semibold text-ink break-words">{sensorName(s)}</h3>
                <ReadingGrid>
                  <Reading label={t('sensors.temperature')} value={fmt(s.celsius)} unit="°C" />
                  <Reading label={t('sensors.humidity')} value={fmt(s.humidity, 0)} unit="%" />
                </ReadingGrid>
              </div>
            ))}
          </div>
        </ResultSection>
      )}

      <ResultSection title={t('sensors.position')}>
        {position ? (
          <>
            <p className="data mb-3 text-ink">{coordinate(position.latitude, 'lat')}<br />{coordinate(position.longitude, 'lon')}</p>
            <ErrorBoundary><Suspense fallback={<div className="h-64 rounded-lg border border-line bg-shallow" />}>
              <BoatMap latitude={position.latitude} longitude={position.longitude} />
            </Suspense></ErrorBoundary>
          </>
        ) : <p className="text-ink-muted">{t('sensors.noPosition')}</p>}
      </ResultSection>

      <ResultSection title={t('sensors.wind')}>
        <div className="space-y-5">
          <ReadingGrid>
            {wind('trueWind', 'environment.wind.speedTrue', 'environment.wind.angleTrueWater')}
            <Reading label={t('sensors.windFrom')} value={bearing('environment.wind.directionTrue')} unit="°" />
          </ReadingGrid>
          <ReadingGrid>{wind('apparentWind', 'environment.wind.speedApparent', 'environment.wind.angleApparent')}</ReadingGrid>
        </div>
      </ResultSection>

      <ResultSection title={t('sensors.sea')}>
        <ReadingGrid>
          <Reading label={t('sensors.depth')} value={fmt(at('environment.depth.belowTransducer'))} unit="m" note={t('sensors.belowTransducer')} />
          <Reading label={t('sensors.seaTemperature')} value={fmt(toCelsius(at('environment.water.temperature')))} unit="°C" />
          <Reading label={t('sensors.speedOverGround')} value={fmt(toKnots(at('navigation.speedOverGround')))} unit={t('sensors.knots')} />
          <Reading label={t('sensors.speedThroughWater')} value={fmt(toKnots(at('navigation.speedThroughWater')))} unit={t('sensors.knots')} />
          <Reading label={t('sensors.course')} value={bearing('navigation.courseOverGroundTrue')} unit="°" />
          <Reading label={t('sensors.heading')} value={bearing('navigation.headingMagnetic')} unit="°" />
        </ReadingGrid>
      </ResultSection>

      {levels.length > 0 && (
        <ResultSection title={t('sensors.tanks')}>
          <ReadingGrid>
            {levels.map(({ type, id, percent }) => {
              const name = t(`sensors.tank.${type}`, { defaultValue: type });
              const several = levels.filter(l => l.type === type).length > 1;
              return <Reading key={`${type}.${id}`} label={several ? `${name} ${id}` : name} value={fmt(percent, 0)} unit="%" />;
            })}
          </ReadingGrid>
        </ResultSection>
      )}

      <p className="border-t border-line pt-5 text-sm text-ink-muted">{t('sensors.disclaimer')}</p>
    </div>
  );
}

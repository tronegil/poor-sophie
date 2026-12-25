import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import ErrorBoundary from '../ErrorBoundary';
import Reading, { ReadingGrid } from './Reading';
import { batteries, cabinSensors, solarWatts, tanks, toBearing, toCelsius, toDegMin, toKnots, toWindAngle } from './units';
import { useFormat } from '../../i18n/format';

// Leaflet is heavy, and the numbers matter more than the map
const BoatMap = lazy(() => import('./BoatMap'));

// The measurements as ready-made pieces, so the sensor page and /monitor can
// group them differently and still show the same numbers. `cabin` and `tanks`
// are false when the boat has no such sensors.
export default function useReadingParts(data) {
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
    return {
      speed: <Reading label={t(`sensors.${label}Speed`)} value={fmt(toKnots(at(speed)))} unit={t('sensors.knots')} />,
      angle: <Reading label={t(`sensors.${label}Angle`)} value={a && num(a.deg, 0)} unit="°" note={a?.side && t(`sensors.${a.side}`)} />,
    };
  };
  const bearing = path => fmt(toBearing(at(path)), 0);
  const levels = tanks(data);
  const cabin = cabinSensors(data);
  const sensorName = s => s.name ?? (s.id === 'refrigerator' ? t('sensors.fridge') : s.id ? t('sensors.sensorNamed', { id: s.id }) : t('sensors.inside'));

  return {
    power: (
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
    ),
    cabin: cabin.length > 0 && (
      <div className="space-y-5">
        {cabin.map(s => (
          <div key={s.key}>
            <h3 className="mb-2 font-semibold text-ink break-words">{sensorName(s)}</h3>
            <ReadingGrid>
              <Reading label={t('sensors.temperature')} value={fmt(s.celsius)} unit="°C" />
              <Reading label={t('sensors.humidity')} value={fmt(s.humidity, 0)} unit="%" />
              {s.hPa != null && <Reading label={t('sensors.pressure')} value={fmt(s.hPa, 0)} unit="hPa" />}
            </ReadingGrid>
          </div>
        ))}
      </div>
    ),
    position: position ? (
      <>
        <p className="data mb-3 text-ink">{coordinate(position.latitude, 'lat')}<br />{coordinate(position.longitude, 'lon')}</p>
        <ErrorBoundary><Suspense fallback={<div className="h-64 rounded-lg border border-line bg-shallow" />}>
          <BoatMap latitude={position.latitude} longitude={position.longitude} />
        </Suspense></ErrorBoundary>
      </>
    ) : <p className="text-ink-muted">{t('sensors.noPosition')}</p>,
    trueWind: wind('trueWind', 'environment.wind.speedTrue', 'environment.wind.angleTrueWater'),
    apparentWind: wind('apparentWind', 'environment.wind.speedApparent', 'environment.wind.angleApparent'),
    windFrom: <Reading label={t('sensors.windFrom')} value={bearing('environment.wind.directionTrue')} unit="°" />,
    depth: <Reading label={t('sensors.depth')} value={fmt(at('environment.depth.belowTransducer'))} unit="m" note={t('sensors.belowTransducer')} />,
    seaTemperature: <Reading label={t('sensors.seaTemperature')} value={fmt(toCelsius(at('environment.water.temperature')))} unit="°C" />,
    speedOverGround: <Reading label={t('sensors.speedOverGround')} value={fmt(toKnots(at('navigation.speedOverGround')))} unit={t('sensors.knots')} />,
    speedThroughWater: <Reading label={t('sensors.speedThroughWater')} value={fmt(toKnots(at('navigation.speedThroughWater')))} unit={t('sensors.knots')} />,
    course: <Reading label={t('sensors.course')} value={bearing('navigation.courseOverGroundTrue')} unit="°" />,
    heading: <Reading label={t('sensors.heading')} value={bearing('navigation.headingMagnetic')} unit="°" />,
    tanks: levels.length > 0 && (
      <ReadingGrid>
        {levels.map(({ type, id, percent }) => {
          const name = t(`sensors.tank.${type}`, { defaultValue: type });
          const several = levels.filter(l => l.type === type).length > 1;
          return <Reading key={`${type}.${id}`} label={several ? `${name} ${id}` : name} value={fmt(percent, 0)} unit="%" />;
        })}
      </ReadingGrid>
    ),
  };
}

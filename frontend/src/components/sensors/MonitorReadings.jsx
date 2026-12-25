import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Columns3, Rows3 } from 'lucide-react';
import ResultSection from '../passage/ResultSection';
import { ForecastPlace, ForecastTable } from './Forecast';
import { ReadingGrid } from './Reading';
import useForecast from './useForecast';
import useReadingParts from './useReadingParts';

const KEY = 'monitor:layout';
const LAYOUTS = [{ id: 'vertical', icon: Rows3 }, { id: 'horizontal', icon: Columns3 }];

// Storage can be blocked; the page must work without it
const savedLayout = () => { try { return localStorage.getItem(KEY) === 'horizontal' ? 'horizontal' : 'vertical'; } catch { return 'vertical'; } };
const saveLayout = id => { try { localStorage.setItem(KEY, id); } catch { /* not remembered */ } };

// /monitor: four groups, under each other or side by side. Each one keeps what
// the boat measured apart from what Yr and BarentsWatch expect.
export default function MonitorReadings({ data, boatId }) {
  const { t } = useTranslation();
  const [layout, setLayout] = useState(savedLayout);
  const parts = useReadingParts(data);
  const { forecast, failed, place, setPlace } = useForecast(boatId);
  const pick = id => { setLayout(id); saveLayout(id); };

  const groups = [
    { id: 'power', content: parts.power },
    {
      id: 'environment',
      content: parts.cabin || parts.tanks
        ? <div className="space-y-6">{parts.cabin}{parts.tanks && <div><h3 className="mb-2 font-semibold text-ink">{t('sensors.tanks')}</h3>{parts.tanks}</div>}</div>
        : <p className="text-ink-muted">{t('monitor.noEnvironment')}</p>,
    },
    { id: 'weather', content: <ReadingGrid>{parts.trueWind.speed}{parts.windFrom}{parts.seaTemperature}</ReadingGrid> },
    {
      id: 'sailing',
      content: (
        <div className="space-y-6">
          <ReadingGrid>
            {parts.speedOverGround}{parts.speedThroughWater}{parts.course}{parts.heading}
            {parts.apparentWind.speed}{parts.apparentWind.angle}{parts.trueWind.angle}{parts.depth}
          </ReadingGrid>
          <div><h3 className="mb-2 font-semibold text-ink">{t('sensors.position')}</h3>{parts.position}</div>
        </div>
      ),
    },
  ].map(g => ({
    id: g.id,
    content: (
      <div className="space-y-6">
        <Part title={t('monitor.measured')}>{g.content}</Part>
        <Part title={t('monitor.forecast.title')}><ForecastTable group={g.id} forecast={forecast} failed={failed} /></Part>
      </div>
    ),
  }));

  return (
    <div className="mt-5">
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div role="group" aria-label={t('monitor.layout')} className="inline-flex rounded-lg border border-line bg-surface p-1">
          {LAYOUTS.map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={layout === id}
              onClick={() => pick(id)}
              className={`flex min-h-[44px] items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors ${layout === id ? 'bg-deep text-deep-on' : 'text-ink-muted hover:bg-shallow hover:text-ink'}`}
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
              {t(`monitor.${id}`)}
            </button>
          ))}
        </div>
        <ForecastPlace forecast={forecast} place={place} onPick={setPlace} />
      </div>
      {layout === 'horizontal'
        ? <SideBySide groups={groups} />
        : groups.map(g => <ResultSection key={g.id} title={t(`monitor.groups.${g.id}`)}>{g.content}</ResultSection>)}
    </div>
  );
}

const Part = ({ title, children }) => (
  <section aria-label={title}>
    <p className="mb-3 inline-block rounded bg-shallow px-2 py-0.5 text-sm font-semibold text-ink">{title}</p>
    {children}
  </section>
);

// Wide screens show all four and use more of the width than the rest of the
// page. Narrower ones scroll sideways, with the next group peeking in.
function SideBySide({ groups }) {
  const { t } = useTranslation();
  return (
    <div
      role="region"
      aria-label={t('monitor.groupsLabel')}
      tabIndex={0}
      className="relative mb-7 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 xl:left-1/2 xl:grid xl:w-[min(calc(100vw-4rem),80rem)] xl:-translate-x-1/2 xl:grid-cols-4 xl:overflow-visible xl:pb-0"
    >
      {groups.map(g => (
        <section key={g.id} className="w-[85%] shrink-0 snap-start rounded-lg border border-line bg-surface p-4 sm:w-[46%] xl:w-auto [&_dl]:grid-cols-2 [&_.ps-map]:h-40 [&_dl]:gap-x-4">
          <h2 className="mb-4 text-lg font-bold leading-tight text-ink">{t(`monitor.groups.${g.id}`)}</h2>
          {g.content}
        </section>
      ))}
    </div>
  );
}

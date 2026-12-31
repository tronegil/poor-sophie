import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Radio, TriangleAlert } from 'lucide-react';
import api from '../api/client';
import ResultSection from '../components/passage/ResultSection';
import { ReadingGrid } from '../components/sensors/Reading';
import useReadingParts from '../components/sensors/useReadingParts';
import { age, isLate } from '../components/sensors/units';
import { numberLocale } from '../i18n/format';

const REFRESH_MS = 60 * 1000;

// Is the boat all right? The last reading it sent, most important first.
// The boat comes from the address, except on /monitor, which passes it in
// together with its own way of laying out the readings, and has its title from Saildash. `showEmpty` shows that
// layout with dashes before the boat has sent anything.
export default function Sensors({ boatId: given, layout: Layout = Readings, showEmpty = false }) {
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
    if (given) return; // no link back to the boat there
    api.get(`/boats/${boatId}`).then(res => setBoatName(res.data.name)).catch(() => {});
  }, [boatId, given]);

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
      {!given && (
        <>
          <Link to={`/boats/${boatId}`} className="inline-flex min-h-[44px] items-center text-sm text-magenta hover:underline">← {boatName || t('sensors.back')}</Link>
          <h1 className="text-3xl font-bold text-ink">{t('sensors.title')}</h1>
        </>
      )}

      {problem && <Notice icon={TriangleAlert} role="alert">{t(`sensors.${problem}`)}</Notice>}
      {reading === undefined && !problem && <p className="mt-4 text-ink-muted">{t('sensors.loading')}</p>}
      {reading === null && !problem && <Notice icon={Radio}><strong className="block">{t('sensors.emptyTitle')}</strong>{t('sensors.emptyText')}</Notice>}
      {reading && problem !== 'noAccess' && <Status reading={reading} now={now} />}
      {(reading || (showEmpty && (reading === null || problem))) && problem !== 'noAccess' && <Layout data={reading?.data ?? {}} boatId={boatId} />}
      {reading && problem !== 'noAccess' && <p className="border-t border-line pt-5 text-sm text-ink-muted">{t('sensors.disclaimer')}</p>}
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
  const parts = useReadingParts(data);
  return (
    <div className="mt-8">
      <ResultSection title={t('sensors.power')}>{parts.power}</ResultSection>
      {parts.cabin && <ResultSection title={t('sensors.climate')}>{parts.cabin}</ResultSection>}
      <ResultSection title={t('sensors.position')}>{parts.position}</ResultSection>
      <ResultSection title={t('sensors.wind')}>
        <div className="space-y-5">
          <ReadingGrid>{parts.trueWind.speed}{parts.trueWind.angle}{parts.windFrom}</ReadingGrid>
          <ReadingGrid>{parts.apparentWind.speed}{parts.apparentWind.angle}</ReadingGrid>
        </div>
      </ResultSection>
      <ResultSection title={t('sensors.sea')}>
        <ReadingGrid>
          {parts.depth}{parts.seaTemperature}{parts.speedOverGround}{parts.speedThroughWater}{parts.course}{parts.heading}
        </ReadingGrid>
      </ResultSection>
      {parts.tanks && <ResultSection title={t('sensors.tanks')}>{parts.tanks}</ResultSection>}
    </div>
  );
}

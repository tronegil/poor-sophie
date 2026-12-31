import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Radio, TriangleAlert } from 'lucide-react';
import api from '../api/client';
import Brick from '../components/screen/Brick';
import PiScreen from '../components/screen/PiScreen';
import { age } from '../components/sensors/units';
import { numberLocale } from '../i18n/format';

const REFRESH_MS = 60 * 1000;
// The Pi sends every minute under way and every half hour in harbour
const LATE_MS = { underWay: 10 * 60 * 1000, harbour: 70 * 60 * 1000 };

// The boat whose Pi reported last; most people have one boat
async function newest(known) {
  const ids = known ? [known] : (await api.get('/boats')).data.map(b => b.id);
  const all = await Promise.all(ids.map(id => api.get(`/boats/${id}/screen`).then(res => ({ boatId: id, screen: res.data.screen }))));
  return all.filter(x => x.screen).sort((a, b) => Date.parse(b.screen.taken_at) - Date.parse(a.screen.taken_at))[0] ?? null;
}

// Room for the screens as they are on board. A phone held upright gets the
// numbers laid out for its width instead, like the Pi's own page does.
const WIDE = '(min-width: 640px)';
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const query = window.matchMedia(WIDE), change = () => setWide(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return wide;
}

// The three maps, loaded once for all the screens.
function useMaps(boatId, version, on) {
  const [images, setImages] = useState([]);
  useEffect(() => {
    if (!on || !boatId || !version) return undefined;
    let current = true;
    [0, 1, 2].forEach(n => {
      const img = new Image();
      img.onload = () => { if (current) setImages(all => Object.assign([...all], { [n]: img })); };
      img.src = mapSrc(boatId, version, n);
    });
    return () => { current = false; };
  }, [boatId, version, on]);
  return useCallback(n => images[n], [images]);
}

const mapSrc = (boatId, version, n) => `/api/boats/${boatId}/screen/map/${n}?v=${Date.parse(version)}`;

// /skjerm, inside Saildash: the same screens as at the chart table, as the Raspberry Pi last sent them.
export default function Screens() {
  const { t } = useTranslation();
  const [found, setFound] = useState(undefined); // undefined = loading, null = nothing sent yet
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [tab, setTab] = useState(0);
  const boatId = found?.boatId;

  const load = useCallback(() => newest(boatId)
    .then(x => { setFound(x); setFailed(false); })
    .catch(() => setFailed(true))
    .finally(() => setNow(Date.now())), [boatId]);

  // Refresh while someone is looking; a hidden tab must not keep the database awake.
  useEffect(() => {
    if (boatId === undefined) load();
    const refresh = () => { if (!document.hidden) load(); };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [load, boatId]);

  const screens = found?.screen.data.screens ?? [];
  const current = screens[Math.min(tab, screens.length - 1)];
  const mapsAt = found?.screen.maps_at;
  const mapUrl = mapsAt ? n => mapSrc(boatId, mapsAt, n) : null;
  const wide = useWide();
  const mapImage = useMaps(boatId, mapsAt, wide);

  return (
    // Wider than the page around it when there is room, so the screens get their real 1024 pixels
    <div className={wide ? 'relative left-1/2 w-[min(1024px,calc(100vw-2rem))] -translate-x-1/2' : 'mx-auto max-w-lg'}>
      {failed && <Notice icon={TriangleAlert} role="alert">{t('screen.failed')}</Notice>}
      {found === undefined && !failed && <p className="mt-4 text-ink-muted">{t('screen.loading')}</p>}
      {found === null && !failed && <Notice icon={Radio}>{t('screen.empty')}</Notice>}
      {current && wide && (
        <>
          <Status screen={found.screen} now={now} />
          <div className="mt-4 space-y-6">
            {screens.map((s, i) => <PiScreen key={i} screen={s} index={i} count={screens.length} mapImage={mapImage} now={now} />)}
          </div>
          <p className="mt-6 border-t border-line pt-5 text-sm text-ink-muted">{t('screen.asOnBoard')} {t('screen.disclaimer')}</p>
        </>
      )}
      {current && !wide && (
        <>
          <Status screen={found.screen} now={now} />
          {screens.length > 1 && (
            <div className="mt-4 flex overflow-x-auto border-b border-line" role="group" aria-label={t('screen.pick')}>
              {screens.map((s, i) => (
                <button key={i} type="button" aria-pressed={s === current} onClick={() => setTab(i)}
                  className={`min-h-[48px] flex-1 whitespace-nowrap border-b-2 px-4 transition-colors ${s === current ? 'border-magenta font-semibold text-ink' : 'border-transparent text-ink-muted hover:bg-shallow'}`}>
                  {s.navn}
                </button>
              ))}
            </div>
          )}
          <div className="mt-3 grid grid-flow-row-dense grid-cols-3 gap-1.5">
            {current.brikker.map((b, i) => <Brick key={`${tab}-${i}`} brick={b} mapUrl={mapUrl} now={now} />)}
          </div>
          <p className="mt-6 border-t border-line pt-5 text-sm text-ink-muted">{t('screen.disclaimer')}</p>
        </>
      )}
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

function Status({ screen, now }) {
  const { t, i18n } = useTranslation();
  const [count, unit] = age(screen.taken_at, now);
  const late = now - Date.parse(screen.taken_at) > LATE_MS[screen.data.underWay ? 'underWay' : 'harbour'];
  const ago = count === 0 ? t('screen.sentNow') : t('screen.sent', { ago: new Intl.RelativeTimeFormat(numberLocale(i18n.language)).format(count, unit) });
  if (late) return <Notice icon={TriangleAlert}><strong className="block">{ago}</strong>{t('screen.late')}</Notice>;
  return <p className="mt-1 text-sm text-ink-muted">{ago}</p>;
}

import { useState, useEffect, useCallback } from 'react';
import { Link2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import PassagePlanner, { inputClass } from '../components/passage/PassagePlanner';
import BoatPicker from '../components/passage/BoatPicker';
import SavedTrips from '../components/passage/SavedTrips';
import HowItWorks from '../components/passage/HowItWorks';
import { BOAT_PRESETS, DEFAULT_PRESET_ID } from '../components/passage/boatPresets';
import { parseShareParams } from '../components/passage/shareLink';
import ThemePicker from '../components/brand/ThemePicker';
import InstallApp from '../components/brand/InstallApp';
import HeelScale from '../components/landing/HeelScale';
import './landing.css';

const BOAT_KEY = 'passage:public:boat';

function loadBoat() {
  try {
    const saved = JSON.parse(localStorage.getItem(BOAT_KEY));
    if (saved?.presetId) return saved;
  } catch { /* ignore */ }
  const p = BOAT_PRESETS.find(b => b.id === DEFAULT_PRESET_ID);
  return { presetId: p.id, name: p.name, loa_m: p.loa_m, displacement_kg: p.displacement_kg, hull_type: p.hull_type, keel_type: p.keel_type };
}

const ROUTE_KEY = 'passage:public';
// The boat an owner last planned with: its id, or '' for a boat type from the list.
// Its presence also tells the next visit to open in the owner's layout.
const OWN_KEY = 'passage:ownBoat';
const readOwn = () => { try { return localStorage.getItem(OWN_KEY); } catch { return null; } };
const writeOwn = v => { try { v === null ? localStorage.removeItem(OWN_KEY) : localStorage.setItem(OWN_KEY, v); } catch { /* ignore */ } };

// What a first-time visitor sees instead of an empty chart: the open crossing
// of Boknafjorden from Tananger to Skudeneshavn, south of Kvitsøy, already scored.
const EXAMPLE_TRIP = {
  waypoints: [
    { lat: 58.937, lon: 5.570 },
    { lat: 58.980, lon: 5.450 },
    { lat: 59.020, lon: 5.330 },
    { lat: 59.100, lon: 5.270 },
    { lat: 59.142, lon: 5.262 },
  ],
  speed: 5.5,
};

// Did this result come from exactly these waypoints?
function sameRoute(result, wps) {
  const legs = result?.legs ?? [];
  if (!wps || legs.length !== wps.length - 1) return false;
  const near = (a, b) => Math.abs(a.lat - b.lat) < 1e-4 && Math.abs(a.lon - b.lon) < 1e-4;
  return legs.every((leg, i) => near(leg.from, wps[i]) && near(leg.to, wps[i + 1]));
}

function hasOwnRoute() {
  try { return (JSON.parse(localStorage.getItem(ROUTE_KEY))?.waypoints?.length ?? 0) > 0; } catch { return false; }
}

// A shared trip in the URL, read once. The query is then removed so a reload
// or further edits behave like normal use.
// Cached at module level so React's double-invoked initialisers (StrictMode)
// see the same trip after the URL has been cleaned.
let sharedTrip;
function takeSharedTrip() {
  if (sharedTrip === undefined) {
    sharedTrip = parseShareParams(window.location.search);
    if (sharedTrip) window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  }
  return sharedTrip;
}

const smooth = () => (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

// The seasickness index at /kvalmeindeks: everything about seasickness and trip
// planning in one place. Open to anyone; signed in with a boat it also offers
// your boats, your saved passages and their alerts.
export default function Landing() {
  const { t, i18n } = useTranslation();
  const { user, loading } = useAuth();
  const [boats, setBoats] = useState(null); // null until we know; [] signed out or without a boat
  // The last scored passage, shown on the scale at the top of the page.
  const [marker, setMarker] = useState(null);

  useEffect(() => {
    if (loading) return undefined;
    let current = true;
    const done = list => { if (current) setBoats(list); };
    if (!user) { writeOwn(null); done([]); }
    else api.get('/boats').then(res => done(res.data)).catch(() => done([]));
    return () => { current = false; };
  }, [user, loading]);

  // Owners go straight to the tool; the introduction is for visitors.
  const owner = boats ? boats.length > 0 : readOwn() !== null;

  const setLang = lng => { i18n.changeLanguage(lng); localStorage.setItem('language', lng); };
  const isEn = i18n.language?.startsWith('en');

  const showResult = () => document.querySelector('#plan [data-results]')?.scrollIntoView({ behavior: smooth(), block: 'start' });
  const how = t('landing.how', { returnObjects: true });

  return (
    <div className="kv">
      <header className="kv-wrap flex flex-wrap items-center justify-between gap-x-4 py-2 min-h-16">
        <a href="/kvalmeindeks" className="text-xl font-extrabold tracking-tight text-ink">{t('landing.brand')}</a>
        <div className="flex items-center gap-3 sm:gap-5">
          <ThemePicker />
          {/* One button, naming the other language in that language. */}
          <button
            type="button"
            lang={isEn ? 'no' : 'en'}
            onClick={() => setLang(isEn ? 'no' : 'en')}
            className="py-1 text-sm font-semibold text-ink underline underline-offset-4 decoration-line hover:decoration-ink"
          >
            {isEn ? 'Norsk' : 'English'}
          </button>
        </div>
      </header>

      <main>
        {/* The question, and the scale that answers it */}
        {!owner && <section className="kv-wrap pt-10 sm:pt-16 pb-16 sm:pb-24">
          <h1 className="max-w-[18ch] text-[2.25rem] sm:text-[3.25rem] leading-[1.02] font-bold">{t('landing.title')}</h1>
          <p className="mt-5 max-w-[54ch] text-lg leading-relaxed text-ink-muted">{t('landing.lead')}</p>
          <a href="#plan" className="mt-7 inline-flex items-center bg-deep text-deep-on px-5 py-3 rounded-lg font-semibold hover:bg-deep-hover transition-colors">
            {t('landing.cta')}
          </a>
          <div className="mt-12 sm:mt-16">
            <HeelScale marker={marker} onMarker={showResult} />
          </div>
        </section>}

        {/* The tool. Mounted once we know whose boats to offer. */}
        <section id="plan" className={`kv-wrap scroll-mt-4 pb-20 sm:pb-28 ${owner ? 'pt-4 sm:pt-8' : ''}`}>
          {boats
            ? <TripTool boats={boats} userId={user?.id} onMarker={setMarker} />
            : <div className="h-[36rem]" aria-busy="true" />}
        </section>

        {/* How, and why */}
        <section className="border-t border-line">
          <div className="kv-wrap py-16 sm:py-24 grid md:grid-cols-[minmax(0,1fr)_minmax(0,38rem)] gap-x-16 gap-y-6">
            <h2 className="text-2xl sm:text-3xl leading-tight font-bold">{t('landing.howTitle')}</h2>
            <div className="space-y-5 text-[1.0625rem] leading-relaxed">
              {Array.isArray(how) && how.map((c, i) => (
                <p key={i}><strong className="font-bold">{c.h}.</strong> <span className="text-ink-muted">{c.p}</span></p>
              ))}
              <HowItWorks
                label={t('landing.fullMath')}
                buttonClassName="inline-flex items-center gap-2 font-semibold text-magenta underline underline-offset-4 decoration-magenta/40 hover:decoration-magenta"
              />
            </div>

            <h2 className="mt-10 md:mt-16 text-2xl sm:text-3xl leading-tight font-bold">{t('landing.whyTitle')}</h2>
            <p className="md:mt-16 text-[1.0625rem] leading-relaxed text-ink-muted">{t('landing.why')}</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="kv-wrap py-10 text-sm text-ink-muted space-y-3 max-w-[68rem]">
          <p className="max-w-[70ch]">{t('landing.footerData')}</p>
          <p>
            {!owner && <>{t('landing.footerOwners')}{' '}</>}
            <Link to="/" className="font-semibold text-ink underline underline-offset-4 decoration-line hover:decoration-ink">{t('landing.footerAbout')}</Link>
          </p>
          <InstallApp />
        </div>
      </footer>
    </div>
  );
}

// Heading, saved passages and planner. `boats` is the signed-in user's own.
function TripTool({ boats, userId, onMarker }) {
  const { t } = useTranslation();
  const owner = boats.length > 0;
  const [searchParams, setSearchParams] = useSearchParams();
  // Alerts and boat pages link to ?boat=<id>&trip=<id>.
  const [wanted, setWanted] = useState(() => ({ boat: searchParams.get('boat'), trip: searchParams.get('trip') }));
  useEffect(() => {
    if (searchParams.has('boat') || searchParams.has('trip')) setSearchParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [shared] = useState(takeSharedTrip);
  // Opened once: coming back to the page later starts from your own last route.
  useEffect(() => { sharedTrip = null; }, []);
  const [example, setExample] = useState(() => !shared && !owner && !hasOwnRoute());

  // Either one of the owner's boats, or a boat type / shared boat.
  const [ownId, setOwnId] = useState(() => {
    if (!owner || shared) return null;
    const saved = readOwn();
    const pick = id => boats.find(b => b.id === id)?.id;
    return pick(wanted.boat) ?? (saved === '' ? null : pick(saved) ?? boats[0].id);
  });
  const own = boats.find(b => b.id === ownId) ?? null;
  const [listed, setListed] = useState(() => (shared?.boat ? { ...shared.boat, name: shared.boat.name || t('landing.customBoat') } : loadBoat()));
  // A shared boat is only visiting, so it isn't remembered as the owner's choice.
  useEffect(() => { if (owner && !shared) writeOwn(ownId ?? ''); }, [owner, shared, ownId]);

  // The planner is remounted (a new key) to open a saved passage or an empty chart.
  const [opened, setOpened] = useState({ key: 0, trip: null });
  const [trips, setTrips] = useState([]);
  const loadTrips = useCallback(() => (ownId ? api.get(`/boats/${ownId}/trips`).then(res => res.data) : Promise.resolve([])), [ownId]);
  const refreshTrips = () => loadTrips().then(setTrips).catch(() => {});
  const openTrip = trip => setOpened(o => ({ key: o.key + 1, trip }));
  useEffect(() => {
    let current = true;
    setTrips([]);
    loadTrips().then(list => {
      if (!current) return;
      setTrips(list);
      const trip = list.find(x => x.id === wanted.trip);
      if (trip) { openTrip(trip); setWanted({}); }
    }).catch(() => {});
    return () => { current = false; };
  }, [loadTrips]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickOwn = id => { setOwnId(id); setOpened(o => ({ ...o, trip: null })); };
  const pickListed = b => {
    if (ownId) pickOwn(null);
    setListed(b);
    try { localStorage.setItem(BOAT_KEY, JSON.stringify(b)); } catch { /* ignore */ }
  };

  const saveTrip = async ({ name, id, waypoints, speedKn, crew }) => {
    const body = { name, waypoints, speedKn, crew };
    const { data } = id ? await api.put(`/boats/${ownId}/trips/${id}`, body) : await api.post(`/boats/${ownId}/trips`, body);
    setOpened(o => ({ ...o, trip: data })); // keep the planner as is; it now edits this saved passage
    refreshTrips();
  };
  const deleteTrip = async trip => {
    await api.delete(`/boats/${ownId}/trips/${trip.id}`).catch(() => {});
    if (opened.trip?.id === trip.id) setOpened(o => ({ ...o, trip: null }));
    refreshTrips();
  };
  const watchTrip = async (trip, threshold) => {
    await api.put(`/boats/${ownId}/trips/${trip.id}/watch`, { threshold });
    refreshTrips();
  };

  // The result is named by its route: the example, the shared trip, or the visitor's own.
  // A result saved from an earlier visit shows too, marked as not fresh.
  const onResult = (data, { saved = false } = {}) => {
    const kind = shared && sameRoute(data, shared.waypoints) ? 'shared'
      : sameRoute(data, EXAMPLE_TRIP.waypoints) ? 'example' : 'yours';
    onMarker({ band: data.total.band, score: data.total.score, kind, saved });
  };
  // Remount the planner on an empty chart, dropping the example route.
  const drawOwn = () => {
    try { localStorage.setItem(ROUTE_KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(ROUTE_KEY) || '{}'), waypoints: [] })); } catch { /* ignore */ }
    setExample(false);
    onMarker(null);
    openTrip(null);
  };

  const hull = own
    ? { name: own.name, loa_m: own.loa_m, displacement_kg: own.displacement_kg, hull_type: own.hull_type, keel_type: own.keel_type }
    : { name: listed.name, loa_m: Number(listed.loa_m), displacement_kg: Number(listed.displacement_kg), hull_type: listed.hull_type, keel_type: listed.keel_type };
  // Your own boat is scored from its profile, any other from the hull data sent along.
  const post = kind => payload => (own
    ? api.post(`/boats/${own.id}/passage/${kind}`, payload)
    : api.post(`/passage/${kind}`, { ...payload, boat: hull })).then(res => res.data);

  let initial = null;
  if (opened.key === 0) initial = shared ?? (example ? EXAMPLE_TRIP : null);
  else if (opened.trip) initial = { waypoints: opened.trip.waypoints, speed: opened.trip.speed_kn, crew: opened.trip.crew };

  const Heading = owner ? 'h1' : 'h2';
  return (
    <>
      <div className="mb-6 max-w-[60ch]">
        {owner && <Link to="/dashboard" className="inline-flex items-center min-h-11 text-sm font-semibold text-magenta hover:underline">← {t('dashboard.myBoats')}</Link>}
        <Heading className="text-3xl sm:text-[2.5rem] leading-[1.05] font-bold">{t('landing.planTitle')}</Heading>
        {example ? (
          <p className="mt-3 text-ink-muted leading-relaxed">
            {t('landing.example')}{' '}
            <button type="button" onClick={drawOwn} className="font-semibold text-magenta underline underline-offset-4 decoration-magenta/40 hover:decoration-magenta">{t('landing.drawOwn')}</button>
          </p>
        ) : (
          <p className="mt-3 text-ink-muted leading-relaxed">{t('landing.planHint')}</p>
        )}
      </div>
      {shared && (
        <p className="mb-3 flex items-center gap-2 text-sm bg-shallow rounded-lg px-4 py-2.5 text-ink">
          <Link2 size={16} strokeWidth={1.75} className="text-magenta shrink-0" aria-hidden="true" />
          {t('passage.shared')}
        </p>
      )}
      {own && !(own.loa_m && own.displacement_kg && own.hull_type && own.keel_type) && (
        <p className="mb-5 bg-band-uncomfortable/15 border border-band-uncomfortable/50 text-ink text-sm rounded-md px-4 py-3 flex flex-wrap gap-x-2">
          <span>{t('passage.boatIncomplete')}</span>
          <Link to={`/boats/${own.id}/edit`} className="underline font-medium">{t('passage.boatIncompleteLink')}</Link>
        </p>
      )}
      {own && trips.length > 0 && (
        <div className="mb-5">
          <SavedTrips trips={trips} activeId={opened.trip?.id} onOpen={openTrip} onDelete={deleteTrip} onWatch={watchTrip} />
        </div>
      )}
      <PassagePlanner
        key={opened.key}
        storageKey={owner ? `passage:user:${userId}` : ROUTE_KEY}
        score={post('score')}
        scoreWindow={post('window')}
        windowKey={own ? own.id : JSON.stringify(hull)}
        shareBoat={own ? hull : listed}
        initial={initial}
        onSaveTrip={own ? saveTrip : undefined}
        loadedTrip={opened.trip}
        onResult={onResult}
        mapHeight="h-[24rem] sm:h-[32rem]"
        mapScrollZoom={false}
        extraControls={<BoatPicker value={listed} onChange={pickListed} own={own} ownBoats={boats} onPickOwn={pickOwn} inputClass={inputClass} />}
      />
    </>
  );
}

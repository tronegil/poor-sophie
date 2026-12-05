import { useEffect } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Wrench, BookOpen, Waves, BellRing, MessageSquare, Link2, ArrowRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import Wordmark from '../components/brand/Wordmark';
import Isobaths from '../components/brand/Isobaths';
import ThemePicker from '../components/brand/ThemePicker';

export const INDEX_PATH = '/kvalmeindeks';

const FEATURES = [
  { key: 'maintenance', icon: Wrench },
  { key: 'wiki', icon: BookOpen },
  { key: 'passage', icon: Waves },
  { key: 'alerts', icon: BellRing },
  { key: 'chat', icon: MessageSquare },
  { key: 'public', icon: Link2 },
];

// Public front page for Poor Sophie, the boat app. The seasickness index has
// its own page at INDEX_PATH; old share links (`/?r=…`) are sent there.
export default function Home() {
  const { t, i18n } = useTranslation();
  const { user, loading } = useAuth();
  const { search, hash } = useLocation();

  useEffect(() => {
    const prev = document.title;
    document.title = t('home.docTitle');
    return () => { document.title = prev; };
  }, [t, i18n.language]);

  // Share links from before the index moved carry the trip in the query.
  if (new URLSearchParams(search).has('r')) return <Navigate to={`${INDEX_PATH}${search}${hash}`} replace />;

  const setLang = lng => { i18n.changeLanguage(lng); localStorage.setItem('language', lng); };
  const isEn = i18n.language?.startsWith('en');
  const signedIn = !loading && !!user;

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Hero on deep water */}
      <div className="relative bg-deep text-deep-on overflow-hidden">
        <Isobaths className="absolute inset-0 w-full h-full pointer-events-none" />
        <header className="relative max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a href="/" className="text-xl text-deep-on"><Wordmark /></a>
          <div className="flex items-center gap-3 sm:gap-5">
            <ThemePicker onDeep />
            <button
              type="button"
              lang={isEn ? 'no' : 'en'}
              onClick={() => setLang(isEn ? 'no' : 'en')}
              className="py-1 text-sm font-semibold text-deep-on underline underline-offset-4 decoration-deep-on/40 hover:decoration-deep-on"
            >
              {isEn ? 'Norsk' : 'English'}
            </button>
            <Link to={signedIn ? '/dashboard' : '/login'} className="hidden sm:inline py-1 text-sm font-semibold text-deep-on/80 hover:text-deep-on transition-colors">
              {signedIn ? t('home.toDashboard') : t('home.login')}
            </Link>
          </div>
        </header>

        <section className="relative max-w-5xl mx-auto px-4 sm:px-8 pt-12 sm:pt-20 pb-20 sm:pb-28">
          <p className="label-mono !text-deep-on/70">{t('home.eyebrow')}</p>
          <h1 className="mt-4 max-w-[16ch] text-[2.25rem] sm:text-[3.5rem] leading-[1.02] font-bold [text-wrap:balance]">{t('home.title')}</h1>
          <p className="mt-6 max-w-[56ch] text-lg leading-relaxed text-deep-on/80">{t('home.lead')}</p>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link
              to={signedIn ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-2 bg-deep-on text-deep px-5 py-3 rounded-lg font-semibold hover:bg-deep-on/90 transition-colors"
            >
              {signedIn ? t('home.toDashboard') : t('home.cta')}
              <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Link to={INDEX_PATH} className="font-semibold text-deep-on underline underline-offset-4 decoration-deep-on/40 hover:decoration-deep-on">
              {t('home.tryIndex')}
            </Link>
          </div>
        </section>
      </div>

      <main>
        {/* What it does */}
        <section className="max-w-5xl mx-auto px-4 sm:px-8 py-16 sm:py-24">
          <h2 className="text-3xl sm:text-[2.5rem] leading-[1.05] font-bold max-w-[22ch] [text-wrap:balance]">{t('home.featuresTitle')}</h2>
          <ul className="mt-10 grid sm:grid-cols-2 gap-x-12 border-t border-line">
            {FEATURES.map(({ key, icon: Icon }) => (
              <li key={key} className="flex gap-4 py-6 border-b border-line">
                <Icon size={22} strokeWidth={1.75} className="mt-1 shrink-0 text-ink-muted" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-lg font-bold">{t(`home.features.${key}.h`)}</h3>
                  <p className="mt-1 text-ink-muted leading-relaxed max-w-[48ch]">{t(`home.features.${key}.p`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* The free index, for everyone */}
        <section className="border-t border-line bg-surface">
          <div className="max-w-5xl mx-auto px-4 sm:px-8 py-16 sm:py-20 grid md:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] gap-x-16 gap-y-6 items-start">
            <div>
              <p className="label-mono">{t('home.indexEyebrow')}</p>
              <h2 className="mt-3 text-2xl sm:text-3xl leading-tight font-bold [text-wrap:balance]">{t('home.indexTitle')}</h2>
            </div>
            <div>
              <p className="text-[1.0625rem] leading-relaxed text-ink-muted">{t('home.indexText')}</p>
              <Link
                to={INDEX_PATH}
                className="mt-6 inline-flex items-center gap-2 bg-deep text-deep-on px-5 py-3 rounded-lg font-semibold hover:bg-deep-hover transition-colors"
              >
                {t('home.indexCta')}
                <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-10 text-sm text-ink-muted flex flex-wrap items-center justify-between gap-4">
          <Wordmark className="text-base text-ink" />
          <p>
            {t('home.footer')}{' '}
            <Link to={signedIn ? '/dashboard' : '/login'} className="font-semibold text-ink underline underline-offset-4 decoration-line hover:decoration-ink">
              {signedIn ? t('home.toDashboard') : t('home.login')}
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

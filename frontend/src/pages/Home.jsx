import { useEffect } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import Wordmark from '../components/brand/Wordmark';

export const INDEX_PATH = '/kvalmeindeks';

const FEATURES = ['maintenance', 'wiki', 'passage', 'alerts', 'chat', 'public'];

const textLink = 'font-semibold text-magenta underline underline-offset-4 decoration-magenta/40 hover:decoration-magenta';

// Public front page for Poor Sophie, the boat app. Deliberately plain: text on
// paper, no hero surface, no icons. Pitch on the left, what it does on the
// right (stacked on phones), one line for the free index. The index has its
// own page at INDEX_PATH; old share links (`/?r=…`) are sent there.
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
  const appPath = signedIn ? '/dashboard' : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <header className="max-w-4xl w-full mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
        <a href="/" className="text-lg"><Wordmark /></a>
        <nav className="flex items-center gap-5 text-sm">
          <button
            type="button"
            lang={isEn ? 'no' : 'en'}
            onClick={() => setLang(isEn ? 'no' : 'en')}
            className="py-2 font-semibold text-ink-muted hover:text-ink transition-colors"
          >
            {isEn ? 'Norsk' : 'English'}
          </button>
          <Link to={appPath} className="py-2 font-semibold text-ink hover:text-ink-muted transition-colors">
            {signedIn ? t('home.toDashboard') : t('home.login')}
          </Link>
        </nav>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 pt-8 sm:pt-16 pb-12 grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-x-16 gap-y-10 items-start">
        <section>
          <h1 className="text-[1.875rem] sm:text-[2.5rem] leading-[1.08] font-bold [text-wrap:balance]">{t('home.title')}</h1>
          <p className="mt-4 max-w-[46ch] text-ink-muted leading-relaxed">{t('home.lead')}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              to={appPath}
              className="inline-flex items-center min-h-11 bg-deep text-deep-on px-4 py-2.5 rounded-lg font-semibold hover:bg-deep-hover transition-colors"
            >
              {signedIn ? t('home.toDashboard') : t('home.cta')}
            </Link>
          </div>
          <p className="mt-8 max-w-[46ch] text-sm text-ink-muted leading-relaxed">
            {t('home.indexTitle')} {t('home.indexText')}{' '}
            <Link to={INDEX_PATH} className={textLink}>{t('home.indexCta')}</Link>
          </p>
        </section>

        <section aria-labelledby="home-features">
          <h2 id="home-features" className="label-mono">{t('home.featuresLabel')}</h2>
          <dl className="mt-3 space-y-3">
            {FEATURES.map(key => (
              <div key={key}>
                <dt className="font-semibold">{t(`home.features.${key}.h`)}</dt>
                <dd className="text-sm text-ink-muted">{t(`home.features.${key}.p`)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </div>
  );
}

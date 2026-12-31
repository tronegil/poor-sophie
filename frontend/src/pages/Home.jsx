import { useEffect } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import SailboatScene from '../components/brand/SailboatScene';
import Wordmark from '../components/brand/Wordmark';

export const INDEX_PATH = '/kvalmeindeks';

// Signed out, /dashboard and /saildash send you to the login, which always lands on your boats.
const LINKS = [
  { key: 'boats', to: '/dashboard' },
  { key: 'onboard', to: '/saildash' },
  { key: 'score', to: INDEX_PATH },
];

// Public front page for Poor Sophie: a sailboat and three ways on: your boats, the
// readings from on board and the seasickness score. The score has its own page at INDEX_PATH; old share
// links (`/?r=…`) are sent there.
export default function Home() {
  const { t, i18n } = useTranslation();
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

  return (
    <div className="min-h-[100svh] flex flex-col bg-paper text-ink">
      <header className="max-w-4xl w-full mx-auto px-4 sm:px-8 pt-4 sm:pt-6 flex items-center justify-between gap-4">
        <h1 className="text-3xl sm:text-5xl"><Wordmark /></h1>
        <button
          type="button"
          lang={isEn ? 'no' : 'en'}
          onClick={() => setLang(isEn ? 'no' : 'en')}
          className="min-h-11 px-2 -mr-2 text-sm font-semibold text-ink-muted hover:text-ink transition-colors"
        >
          {isEn ? 'Norsk' : 'English'}
        </button>
      </header>

      <main className="flex-1 flex flex-col">
        <div className="relative flex-1 min-h-[17rem] max-h-[36rem] overflow-hidden mt-auto">
          <SailboatScene className="absolute bottom-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2" />
        </div>

        <nav aria-label={t('home.navLabel')} className="-mt-px bg-deep text-deep-on">
          <ul className="max-w-4xl mx-auto px-4 sm:px-8 pt-4 pb-10 sm:pb-14 grid md:grid-cols-3 gap-x-10">
            {LINKS.map(({ key, to }) => (
              <li key={key}>
                <Link to={to} className="group block border-t border-deep-on/30 hover:border-deep-on py-5 transition-colors focus-visible:outline-deep-on">
                  <span className="flex items-center justify-between gap-3 font-display font-bold tracking-tight text-2xl">
                    {t(`home.${key}.h`)}
                    <ArrowRight size={24} strokeWidth={1.75} className="shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                  <span className="mt-1 block text-deep-on/80">{t(`home.${key}.p`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
    </div>
  );
}

import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const VIEWS = [
  { key: 'monitor', to: '/monitor' },
  { key: 'screens', to: '/skjerm' },
];

// Everything from on board in one place: the frame around /monitor and /skjerm,
// which keep their own addresses. /saildash opens the first of them.
export default function Saildash() {
  const { t } = useTranslation();
  return (
    <>
      <header className="max-w-3xl mx-auto mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-line">
        <h1 className="pb-2 text-3xl font-bold text-ink">Saildash</h1>
        <nav aria-label={t('saildash.pick')} className="flex w-full sm:w-auto">
          {VIEWS.map(({ key, to }) => (
            <NavLink
              key={key}
              to={to}
              className={({ isActive }) => `-mb-px flex min-h-[48px] flex-1 items-center justify-center border-b-2 px-4 transition-colors ${isActive ? 'border-magenta font-semibold text-ink' : 'border-transparent text-ink-muted hover:bg-shallow'}`}
            >
              {t(`saildash.${key}`)}
            </NavLink>
          ))}
        </nav>
      </header>
      <Outlet />
    </>
  );
}

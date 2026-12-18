import { useTranslation } from 'react-i18next';

// One measurement: label, value, and a short note such as "to port". A missing
// value is a dash, never a zero: "no data" and "nothing" are not the same.
export default function Reading({ label, value, unit, note }) {
  const { t } = useTranslation();
  const missing = value == null;
  return (
    <div className="min-w-0">
      <dt className="label-mono break-words">{label}</dt>
      <dd className="mt-1">
        {missing ? (
          <span className="data text-2xl text-ink-muted"><span aria-hidden="true">–</span><span className="sr-only">{t('sensors.noData')}</span></span>
        ) : (
          <>
            <span className="data text-2xl text-ink">{value}</span>
            {unit && <span className="data text-sm text-ink-muted ml-1">{unit}</span>}
            {note && <span className="block text-sm text-ink-muted">{note}</span>}
          </>
        )}
      </dd>
    </div>
  );
}

export const ReadingGrid = ({ children }) => <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5">{children}</dl>;

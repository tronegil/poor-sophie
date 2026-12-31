import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OctagonAlert, TriangleAlert } from 'lucide-react';
import { useFormat, numberLocale } from '../../i18n/format';

// One brick from the screens at the chart table. The Raspberry Pi has already
// turned the measurements into text, so this only lays them out for a phone.
// `s` is [kind, ...content]; the shapes are checked in backend/src/services/screen.js.
const FULL = 'col-span-3';

export default function Brick({ brick, mapUrl, now }) {
  const { s, k, w, h } = brick;
  const View = VIEWS[s[0]];
  return View ? <View s={s} k={k} w={w} h={h} mapUrl={mapUrl} now={now} /> : null;
}

function Panel({ span = '', label, children }) {
  return (
    <div className={`${span} flex min-h-[80px] min-w-0 flex-col justify-between gap-1 rounded-md border border-line bg-surface p-2.5`}>
      {label && <h3 className="break-words text-[13px] leading-tight text-ink-muted">{label}</h3>}
      {children}
    </div>
  );
}

function Num({ s: [, label, sent, unit, note, tone], k, w, h, now }) {
  const { t, i18n } = useTranslation();
  const Warning = tone === 'red' ? OctagonAlert : TriangleAlert;
  const { time } = useFormat();
  // A clock from the boat would show when it last reported, so use the phone's own
  const value = k === 'klokke' ? time(now)
    : k === 'dato' ? new Date(now).toLocaleDateString(numberLocale(i18n.language), { day: 'numeric', month: 'long' }) : sent;
  const title = k === 'dato' ? new Date(now).toLocaleDateString(numberLocale(i18n.language), { weekday: 'long' }) : label;
  const length = value.length + unit.length / 2;
  const big = h > 1 && length < 9 && !note;
  const span = big || length > 12 ? FULL : length > 7.5 || (w > 2 && value.length > 6) ? 'col-span-2' : '';
  return (
    <Panel span={span} label={title}>
      <div className={`data whitespace-nowrap font-semibold text-ink ${big ? 'text-7xl' : 'text-xl'}`}>
        {value}{unit && <span className="ml-1 text-xs font-normal text-ink-muted">{unit}</span>}
      </div>
      {(note || tone) && (
        <div className="flex items-center gap-1 text-xs leading-tight text-ink-muted">
          {tone && <Warning size={14} strokeWidth={1.75} className={`shrink-0 ${tone === 'red' ? 'text-band-ashore' : 'text-ink'}`} aria-hidden="true" />}
          {tone && <span className="sr-only">{t(`screen.tone.${tone}`)}</span>}
          {note}
        </div>
      )}
    </Panel>
  );
}

const LEVELS = { '#ffd400': 'yellow', '#ff8c00': 'orange', '#b3200e': 'red' };

function Alert({ s: [, text, background] }) {
  const { t } = useTranslation();
  const level = Object.hasOwn(LEVELS, background) && LEVELS[background];
  return (
    <div className={`${FULL} flex gap-2.5 rounded-md border border-line p-3 text-ink ${level ? 'bg-shallow font-semibold' : 'bg-surface'}`}>
      {level && <TriangleAlert size={20} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />}
      <p className="min-w-0 break-words">{level && `${t(`screen.level.${level}`)}: `}{text}</p>
    </div>
  );
}

const Text = ({ s: [, label, text] }) => <Panel span={FULL} label={label}><p className="break-words text-ink">{text}</p></Panel>;
const Note = ({ s: [, text] }) => <div className={`${FULL} whitespace-pre-wrap break-words rounded-md bg-shallow p-3 font-medium text-ink`}>{text}</div>;

function MapBrick({ s: [, fixed], mapUrl }) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState(0);
  const n = fixed ?? picked;
  const names = ['wind', 'sea', 'wind6'].map(x => t(`screen.map.${x}`));
  return (
    <div className={`${FULL} overflow-hidden rounded-md border border-line bg-surface`}>
      {fixed === null && (
        <div className="flex">
          {names.map((name, i) => (
            <button key={name} type="button" aria-pressed={i === n} onClick={() => setPicked(i)}
              className={`min-h-[44px] flex-1 border-b-2 px-1 text-sm transition-colors ${i === n ? 'border-magenta font-semibold text-ink' : 'border-transparent text-ink-muted hover:bg-shallow'}`}>
              {name}
            </button>
          ))}
        </div>
      )}
      {mapUrl
        ? <img key={n} src={mapUrl(n)} alt={t('screen.mapAlt', { name: names[n] })} width={680} height={780} className="block h-auto w-full" />
        : <p className="p-6 text-center text-ink-muted">{t('screen.noMap')}</p>}
    </div>
  );
}

function List({ s: [, label, rows] }) {
  return (
    <Panel span={FULL} label={label}>
      <ul>{rows.map(([name, value], i) => <li key={i} className="flex justify-between gap-3 py-1 text-ink"><span className="truncate">{name}</span><span className="data whitespace-nowrap text-ink-muted">{value}</span></li>)}</ul>
    </Panel>
  );
}

function Line({ s: [, label, pts, unit, digits, ticks] }) {
  const { num } = useFormat();
  const values = pts.map(p => p[1]);
  const lo = Math.min(...values), hi = Math.max(...values);
  const right = digits === null ? 0 : 64;
  const pad = Math.max((hi - lo) * 0.08, digits === 1 ? 0.25 : 1);
  const X = x => (Math.max(0, x) / 100) * (360 - right);
  const Y = v => 104 - ((v - lo + pad) / (hi - lo + 2 * pad)) * 98;
  // A gap in the measurements must look like a gap
  const d = pts.map(([x, v], i) => `${i && x - pts[i - 1][0] <= 3 ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const ends = digits === null ? [] : Y(lo) - Y(hi) > 18 ? [hi, lo] : [hi];
  return (
    <Panel span={FULL} label={label}>
      <svg viewBox="0 0 360 130" className="data w-full text-xs" aria-hidden="true">
        {ticks.map(([x, name]) => (
          <g key={name}><path d={`M${X(x)} 4V106`} className="stroke-line" /><text x={X(x)} y={124} textAnchor="middle" className="fill-ink-muted">{name}</text></g>
        ))}
        <path d={d} fill="none" strokeWidth={2.5} strokeLinejoin="round" className="stroke-ink" />
        {ends.map(v => <text key={v} x={360} y={Y(v) + 4} textAnchor="end" className="fill-ink">{num(v, digits)} {unit}</text>)}
      </svg>
    </Panel>
  );
}

function Bars({ s: [, label, all] }) {
  const rows = all.slice(0, 12);
  const step = 360 / (rows.length || 1);
  const most = Math.max(12, ...rows.map(r => r[1]));
  return (
    <Panel span={FULL} label={label}>
      <svg viewBox="0 0 360 136" className="data w-full text-xs" aria-hidden="true">
        {rows.map(([hour, wind, , from], i) => {
          const y = Math.min(90, 92 - (wind / most) * 74), mid = i * step + step / 2;
          return (
            <g key={i}>
              <rect x={i * step + 2} y={y} width={step - 4} height={92 - y} className="fill-ink-muted" />
              <text x={mid} y={y - 5} textAnchor="middle" className="fill-ink text-sm font-semibold">{wind}</text>
              <path d="M0-9L6 2 2 1V9H-2V1L-6 2Z" transform={`translate(${mid} 106) rotate(${from + 180})`} className="fill-ink" />
              <text x={mid} y={132} textAnchor="middle" className="fill-ink-muted">{hour}</text>
            </g>
          );
        })}
      </svg>
    </Panel>
  );
}

function Rose({ s: [, label, angle, speed] }) {
  return (
    <Panel span={FULL} label={label}>
      <svg viewBox="-60 -56 120 112" className="data mx-auto w-full max-w-[300px]" aria-hidden="true">
        <circle r={52} className="fill-paper stroke-ink-muted" strokeWidth={1.5} />
        {[...Array(12)].map((_, i) => <path key={i} d={`M0-50V${i % 3 ? -46 : -43}`} transform={`rotate(${i * 30})`} className="stroke-ink" />)}
        <path d="M-8-51H8L0-30Z" transform={`rotate(${angle})`} className="fill-ink" />
        <path d="M0-24L9-3 7.5 17H-7.5L-9-3Z" fill="none" className="stroke-ink-muted" />
        <text y={6} textAnchor="middle" fontSize={17} strokeWidth={3} paintOrder="stroke" className="fill-ink stroke-paper font-semibold">{speed}</text>
        <text y={36} textAnchor="middle" fontSize={8} className="fill-ink-muted">m/s</text>
      </svg>
    </Panel>
  );
}

const VIEWS = { num: Num, alert: Alert, text: Text, note: Note, map: MapBrick, list: List, line: Line, bars: Bars, rose: Rose };

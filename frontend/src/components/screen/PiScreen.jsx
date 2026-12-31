import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { drawScreen, loadFonts } from './pi';
import { box, place, W, H } from './piLayout';

const DAYS = ['Søndag', 'Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag'];

// The clock on board shows the time now, not the time the Pi last sent.
function live(brick, now) {
  const d = new Date(now), [kind, label, , ...rest] = brick.s;
  if (brick.k === 'klokke') return { ...brick, s: [kind, label, d.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }), ...rest] };
  if (brick.k === 'dato') return { ...brick, s: [kind, DAYS[d.getDay()], d.toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' }), ...rest] };
  return brick;
}

const words = s => (s[0] === 'num' ? `${s[1]} ${s[2]} ${s[3]} ${s[4]}`.trim() : s[0] === 'map' ? null : s[1]);

/**
 * One screen exactly as it looks at the chart table, 1024 x 600. A tap on a map
 * that changes on board gives the next map.
 * @param {(n:number) => HTMLImageElement|undefined} mapImage
 */
export default function PiScreen({ screen, index, count, mapImage, now }) {
  const { t } = useTranslation();
  const canvas = useRef(null);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState(0);
  const bricks = useMemo(() => place(screen.brikker), [screen]);

  useEffect(() => { let on = true; loadFonts().then(() => { if (on) setReady(true); }); return () => { on = false; }; }, []);

  useEffect(() => {
    if (!ready) return;
    const k = Math.max(1, window.devicePixelRatio || 1), el = canvas.current;
    el.width = W * k; el.height = H * k;
    const c = el.getContext('2d');
    c.scale(k, k);
    drawScreen(c, { name: screen.navn, bricks: bricks.map(b => live(b, now)) }, { index, count }, mapImage, picked, t('screen.noMap'));
  }, [ready, screen, bricks, index, count, mapImage, picked, now, t]);

  const names = ['wind', 'sea', 'wind6'].map(x => t(`screen.map.${x}`));
  return (
    <section>
      <h2 className="sr-only">{screen.navn}</h2>
      <div className="relative">
        <canvas ref={canvas} width={W} height={H} role="img" aria-label={bricks.map(b => words(live(b, now).s)).filter(Boolean).join('. ')} className="block h-auto w-full" />
        {bricks.filter(b => b.s[0] === 'map' && b.s[1] === null).map(b => {
          const { x, y, w, h } = box(b);
          return (
            <button key={`${b.x}-${b.y}`} type="button" onClick={() => setPicked(n => (n + 1) % 3)}
              aria-label={t('screen.nextMap', { name: names[picked] })} title={t('screen.nextMap', { name: names[picked] })}
              className="absolute cursor-pointer"
              style={{ left: `${x / W * 100}%`, top: `${y / H * 100}%`, width: `${w / W * 100}%`, height: `${h / H * 100}%` }} />
          );
        })}
      </div>
    </section>
  );
}

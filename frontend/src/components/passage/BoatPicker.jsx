import { useTranslation } from 'react-i18next';
import { BOAT_PRESETS, CUSTOM_ID } from './boatPresets';

const OWN = 'own:';

// Boat-type dropdown with an "other boat" escape hatch that exposes the four
// hull fields the model uses. `value` = { presetId, loa_m, displacement_kg, hull_type, keel_type }.
// A signed-in owner also gets their own boats first: `own` is the one in use, if any.
export default function BoatPicker({ value, onChange, own = null, ownBoats = [], onPickOwn, inputClass }) {
  const { t } = useTranslation();
  const isCustom = !own && value.presetId === CUSTOM_ID;

  const pick = e => {
    const id = e.target.value;
    if (id.startsWith(OWN)) { onPickOwn(id.slice(OWN.length)); return; }
    if (id === CUSTOM_ID) { onChange({ ...value, presetId: CUSTOM_ID }); return; }
    const p = BOAT_PRESETS.find(b => b.id === id);
    if (p) onChange({ presetId: id, name: p.name, loa_m: p.loa_m, displacement_kg: p.displacement_kg, hull_type: p.hull_type, keel_type: p.keel_type });
  };
  const set = field => e => onChange({ ...value, [field]: e.target.value, name: t('landing.customBoat') });

  const types = [
    ...BOAT_PRESETS.map(b => <option key={b.id} value={b.id}>{b.name} · {b.loa_m} m</option>),
    <option key={CUSTOM_ID} value={CUSTOM_ID}>{t('landing.customBoat')}…</option>,
  ];

  return (
    <div className="space-y-2">
      <div>
        <label htmlFor="boat-picker" className="block label-mono mb-1.5">{t('landing.boat')}</label>
        <select id="boat-picker" value={own ? OWN + own.id : value.presetId} onChange={pick} className={`${inputClass} w-full`}>
          {ownBoats.length > 0 ? (
            <>
              <optgroup label={t('dashboard.myBoats')}>
                {ownBoats.map(b => <option key={b.id} value={OWN + b.id}>{b.name}</option>)}
              </optgroup>
              <optgroup label={t('landing.boatTypes')}>{types}</optgroup>
            </>
          ) : types}
        </select>
      </div>
      {isCustom && (
        <div className="grid grid-cols-2 gap-2">
          <input type="number" step="0.1" min="3" max="60" value={value.loa_m ?? ''} onChange={set('loa_m')} className={inputClass} placeholder={t('boat.loa')} aria-label={t('boat.loa')} />
          <input type="number" step="50" min="200" value={value.displacement_kg ?? ''} onChange={set('displacement_kg')} className={inputClass} placeholder={t('boat.displacement')} aria-label={t('boat.displacement')} />
          <select value={value.hull_type ?? 'monohull'} onChange={set('hull_type')} className={inputClass} aria-label={t('boat.hullType')}>
            {['monohull', 'catamaran', 'trimaran'].map(h => <option key={h} value={h}>{t(`boat.hull.${h}`)}</option>)}
          </select>
          <select value={value.keel_type ?? 'fin'} onChange={set('keel_type')} className={inputClass} aria-label={t('boat.keelType')}>
            {['fin', 'long', 'bilge', 'lifting', 'centerboard'].map(k => <option key={k} value={k}>{t(`boat.keel.${k}`)}</option>)}
          </select>
        </div>
      )}
    </div>
  );
}

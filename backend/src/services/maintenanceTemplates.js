// The default maintenance tasks every new boat starts with. Names come from
// the backend translation files (maintenance.tasks.<key>) and are stored in
// both languages when a boat's task list is seeded.
const { t } = require('../i18n');

const TEMPLATES = [
  // Spring
  { key: 'antifouling',      season: 'spring', sort_order: 1 },
  { key: 'hull_inspection',  season: 'spring', sort_order: 2 },
  { key: 'sea_cocks',        season: 'spring', sort_order: 3 },
  { key: 'engine_service',   season: 'spring', sort_order: 4 },
  { key: 'battery_check',    season: 'spring', sort_order: 5 },
  { key: 'safety_gear',      season: 'spring', sort_order: 6 },
  { key: 'rigging_check',    season: 'spring', sort_order: 7 },
  { key: 'winch_service',    season: 'spring', sort_order: 8 },
  { key: 'sail_inspection',  season: 'spring', sort_order: 9 },
  { key: 'through_hull',     season: 'spring', sort_order: 10 },
  // Summer
  { key: 'nav_lights',       season: 'summer', sort_order: 1 },
  { key: 'bilge_pump',       season: 'summer', sort_order: 2 },
  { key: 'epirb_check',      season: 'summer', sort_order: 3 },
  { key: 'flares_check',     season: 'summer', sort_order: 4 },
  // Autumn
  { key: 'winterize_engine', season: 'autumn', sort_order: 1 },
  { key: 'sail_storage',     season: 'autumn', sort_order: 2 },
  { key: 'freshwater_drain', season: 'autumn', sort_order: 3 },
  { key: 'hull_wash',        season: 'autumn', sort_order: 4 },
  { key: 'battery_winter',   season: 'autumn', sort_order: 5 },
  // Winter
  { key: 'insurance',        season: 'winter', sort_order: 1 },
  { key: 'mooring_check',    season: 'winter', sort_order: 2 },
  { key: 'equipment_inv',    season: 'winter', sort_order: 3 },
  { key: 'vhf_service',      season: 'winter', sort_order: 4 },
];

/** The rows to insert for a new boat, with the name in both languages. */
function templateRows() {
  return TEMPLATES.map(({ key, season, sort_order }) => ({
    key,
    name_en: t('en', `maintenance.tasks.${key}`),
    name_no: t('no', `maintenance.tasks.${key}`),
    season,
    sort_order,
  }));
}

module.exports = { TEMPLATES, templateRows };

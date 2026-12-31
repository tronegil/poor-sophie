const { Router, json } = require('express');
const pool = require('../config/db');
const { authenticate, hasBearer } = require('../middleware/auth');
const { parseScreen } = require('../services/screen');

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// The Raspberry Pi pushes its screens here. It has its own key, so a lost Pi can
// be shut out without touching the sensor plugin. The key only writes to SENSOR_BOAT_ID.
const ingest = Router();

function requireKey(req, res, next) {
  const secret = process.env.SCREEN_INGEST_SECRET;
  if (!secret || !UUID.test(process.env.SENSOR_BOAT_ID || '')) return res.status(503).json({ error: 'Screen ingest is not configured' });
  if (!hasBearer(req, secret)) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

// The key is checked before the body is read. Mount before the app-wide JSON parser.
ingest.post('/ingest', requireKey, json({ limit: '3mb' }), async (req, res) => {
  const parsed = parseScreen(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { takenAt, data, maps } = parsed;
  try {
    // Without maps the ones already stored are kept. An older picture never replaces a newer one.
    const { rowCount } = await pool.query(
      `INSERT INTO boat_screens AS b (boat_id, taken_at, data, maps, maps_at)
       VALUES ($1, $2::timestamptz, $3::jsonb, $4::bytea[], CASE WHEN $4::bytea[] IS NULL THEN NULL ELSE $2::timestamptz END)
       ON CONFLICT (boat_id) DO UPDATE SET taken_at = EXCLUDED.taken_at, received_at = NOW(), data = EXCLUDED.data,
         maps = COALESCE(EXCLUDED.maps, b.maps), maps_at = COALESCE(EXCLUDED.maps_at, b.maps_at)
       WHERE b.taken_at <= EXCLUDED.taken_at`,
      [process.env.SENSOR_BOAT_ID, takenAt, JSON.stringify(data), maps]
    );
    res.json({ stored: rowCount === 1 });
  } catch (err) {
    console.error('Screen ingest failed:', err.message);
    res.status(500).json({ error: 'Could not store the screens' });
  }
});

ingest.use((err, _req, res, next) => {
  if (!err.status || err.status >= 500) return next(err);
  res.status(err.status).json({ error: err.status === 413 ? 'Too large' : 'Invalid JSON' });
});

// Owner only, also for public boats: the map shows where the boat is.
const boatScreen = Router({ mergeParams: true });

async function ownerOnly(req, res, next) {
  const { boatId } = req.params;
  if (!UUID.test(boatId)) return res.status(404).json({ error: 'Boat not found' });
  try {
    const { rows: [boat] } = await pool.query('SELECT user_id FROM boats WHERE id = $1', [boatId]);
    if (!boat) return res.status(404).json({ error: 'Boat not found' });
    if (boat.user_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    res.set('Cache-Control', 'private, no-store');
    next();
  } catch (err) {
    console.error('Reading screens failed:', err.message);
    res.status(500).json({ error: 'Could not read the screens' });
  }
}

boatScreen.get('/', authenticate, ownerOnly, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT taken_at, maps_at, data FROM boat_screens WHERE boat_id = $1', [req.params.boatId]);
    res.json({ screen: rows[0] ?? null });
  } catch (err) {
    console.error('Reading screens failed:', err.message);
    res.status(500).json({ error: 'Could not read the screens' });
  }
});

boatScreen.get('/map/:n', authenticate, ownerOnly, async (req, res) => {
  if (!/^[0-2]$/.test(req.params.n)) return res.status(404).json({ error: 'No such map' });
  try {
    const { rows } = await pool.query('SELECT maps[$2::int] AS map FROM boat_screens WHERE boat_id = $1', [req.params.boatId, Number(req.params.n) + 1]);
    if (!rows[0]?.map) return res.status(404).json({ error: 'No map yet' });
    res.type('image/jpeg').send(rows[0].map);
  } catch (err) {
    console.error('Reading map failed:', err.message);
    res.status(500).json({ error: 'Could not read the map' });
  }
});

module.exports = { ingest, boatScreen };

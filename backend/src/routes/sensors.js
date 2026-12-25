const { Router, json } = require('express');
const pool = require('../config/db');
const { authenticate, hasBearer } = require('../middleware/auth');
const { parseReadings } = require('../services/sensors');
const vrm = require('../services/vrm');

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// The boat pushes its readings here. The key only ever writes to the one boat
// in SENSOR_BOAT_ID; the request cannot choose another.
const ingest = Router();

function requireKey(req, res, next) {
  const secret = process.env.SENSOR_INGEST_SECRET;
  if (!secret || !UUID.test(process.env.SENSOR_BOAT_ID || '')) return res.status(503).json({ error: 'Sensor ingest is not configured' });
  if (!hasBearer(req, secret)) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

// The key is checked before the body is read, so a stranger cannot make us
// parse anything. Needs to be mounted before the app-wide JSON parser.
ingest.post('/ingest', requireKey, json({ limit: '1mb' }), async (req, res) => {
  const boatId = process.env.SENSOR_BOAT_ID;
  const parsed = parseReadings(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { readings, rejected, dropped } = parsed;
  if (!readings.length) return res.status(400).json({ error: 'No usable readings', rejected, dropped });
  try {
    const { rowCount } = await pool.query(
      `INSERT INTO sensor_readings (boat_id, taken_at, data)
       SELECT $1, * FROM unnest($2::timestamptz[], $3::jsonb[])
       ON CONFLICT (boat_id, taken_at) DO NOTHING`,
      [boatId, readings.map(r => r.takenAt), readings.map(r => JSON.stringify(r.data))]
    );
    res.json({ stored: rowCount, duplicates: readings.length - rowCount, rejected, dropped });
  } catch (err) {
    console.error('Sensor ingest failed:', err.message);
    res.status(500).json({ error: 'Could not store the readings' });
  }
});

ingest.use((err, _req, res, next) => {
  if (!err.status || err.status >= 500) return next(err);
  res.status(err.status).json({ error: err.status === 413 ? 'Too many readings at once' : 'Invalid JSON' });
});

// What the dashboard reads. Owner only, also for public boats: the position
// shows where the boat is.
const boatSensors = Router({ mergeParams: true });

boatSensors.get('/latest', authenticate, async (req, res) => {
  const { boatId } = req.params;
  if (!UUID.test(boatId)) return res.status(404).json({ error: 'Boat not found' });
  try {
    const { rows: [boat] } = await pool.query('SELECT user_id FROM boats WHERE id = $1', [boatId]);
    if (!boat) return res.status(404).json({ error: 'Boat not found' });
    if (boat.user_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    let vrmFailed = false;
    const fromVrm = await vrm.getReading(boatId).catch(err => { console.error('VRM failed:', err.message); vrmFailed = true; return null; });
    const { rows } = await pool.query(
      'SELECT taken_at, data FROM sensor_readings WHERE boat_id = $1 ORDER BY taken_at DESC LIMIT 1', [boatId]
    );
    res.set('Cache-Control', 'private, no-store');
    const stored = rows[0] ?? null;
    // "Could not fetch" and "nothing sent yet" must not look the same
    if (vrmFailed && !stored) return res.status(502).json({ error: 'Could not reach VRM' });
    const newest = fromVrm && !(stored && new Date(stored.taken_at) > new Date(fromVrm.taken_at)) ? fromVrm : stored;
    res.json({ reading: newest });
  } catch (err) {
    console.error('Reading sensors failed:', err.message);
    res.status(500).json({ error: 'Could not read the sensors' });
  }
});

module.exports = { ingest, boatSensors };

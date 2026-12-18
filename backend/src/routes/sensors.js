const pool = require('../config/db');
const { Router } = require('express');
const { authenticate, hasBearer } = require('../middleware/auth');
const { parseReadings } = require('../services/sensors');

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// The boat pushes its readings here. The key only ever writes to the one boat
// in SENSOR_BOAT_ID; the request cannot choose another.
const ingest = Router();

ingest.post('/ingest', async (req, res) => {
  const secret = process.env.SENSOR_INGEST_SECRET;
  const boatId = process.env.SENSOR_BOAT_ID;
  if (!secret || !UUID.test(boatId || '')) return res.status(503).json({ error: 'Sensor ingest is not configured' });
  if (!hasBearer(req, secret)) return res.status(401).json({ error: 'Unauthorized' });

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
    const { rows } = await pool.query(
      'SELECT taken_at, data FROM sensor_readings WHERE boat_id = $1 ORDER BY taken_at DESC LIMIT 1', [boatId]
    );
    res.set('Cache-Control', 'private, no-store');
    res.json({ reading: rows[0] ?? null });
  } catch (err) {
    console.error('Reading sensors failed:', err.message);
    res.status(500).json({ error: 'Could not read the sensors' });
  }
});

module.exports = { ingest, boatSensors };
